// babel-plugin-transform-es2015-modules-simple-commonjs (MIT, https://github.com/finom/babel-plugin-transform-es2015-modules-simple-commonjs),
// copied here because the version on npm depends on Babel 6 packages with known advisories.
module.exports = function(api) {
	let t = api.types;

	// Babel 6 templates take $0, $1 as arguments, Babel 7 and later as one array
	let template = (code) => {
		let build = api.template(code);
		return api.assertVersion ? (...args) => build(args) : build;
	};

	let buildRequire = template(`
 	require($0);
`);

	let buildRequireDefault = template(`
 	require($0).default;
`);

	let buildExportsAssignment = template(`
 	module.exports = $0;
`);

	let buildNamedExportsAssignment = template(`
	exports.$0 = $1;
`);

	let buildExportAll = template(`
	for(var $1 in $0) {
		if ($1 !== "default") {
			exports[$1] = $0[$1];
		}
	}
`);

	return {
		visitor: {
			Program: {
				// adds "use strict" like babel-plugin-transform-strict-mode did
				enter(path, state) {
					if (state.opts.strict === false || state.opts.strictMode === false) return;
					for (let directive of path.node.directives) {
						if (directive.value.value === "use strict") return;
					}
					path.unshiftContainer("directives", t.directive(t.directiveLiteral("use strict")));
				},
				exit(path, file) {
					let sources = [],
						anonymousSources = [],
						{ scope } = path,
						hasDefaultExport = false,
						hasNamedExports = false,
						lastExportPath = null;

					// rename these commonjs variables if they're declared in the file
					scope.rename("module");
					scope.rename("exports");
					scope.rename("require");

					let body = path.get("body");

					function addSource(path) {
						let importedID = path.scope.generateUidIdentifier(path.node.source.value);

						sources.push(t.variableDeclaration("var", [
							t.variableDeclarator(importedID, buildRequire(
								path.node.source
							).expression)
						]));

						return importedID;
					}

					for (let path of body) {
						if (path.isExportDefaultDeclaration()) {
							hasDefaultExport = true;
							lastExportPath = path;
							let declaration = path.get("declaration");
							if(declaration.type == 'FunctionDeclaration') {
								if(declaration.node.id) {
									path.replaceWithMultiple ([
										buildExportsAssignment(declaration.node.id),
										declaration.node
									]);
								} else {
									path.replaceWith(buildExportsAssignment(t.toExpression(declaration.node)));
								}
							} else if (declaration.type == 'ClassDeclaration') {
								if (declaration.node.id) {
									path.replaceWithMultiple([
										declaration.node,
										buildExportsAssignment(declaration.node.id)
									]);
								} else {
									path.replaceWith(buildExportsAssignment(t.toExpression(declaration.node)));
								}
							} else {
								path.replaceWith(buildExportsAssignment(declaration.node));
							}
							continue;
						}

						if (path.isImportDeclaration()) {
							let specifiers = path.node.specifiers;
							let is2015Compatible = path.node.source.value.match(/babel-runtime[\\\/]/);
							if (specifiers.length == 0) {
								anonymousSources.push(buildRequire(path.node.source));
							} else if (specifiers.length == 1 && specifiers[0].type == 'ImportDefaultSpecifier') {
								let template = is2015Compatible ? buildRequireDefault : buildRequire;
								sources.push(t.variableDeclaration("var", [
									t.variableDeclarator(t.identifier(specifiers[0].local.name), template (
										path.node.source
									).expression)
								]));
							} else {
								let importedID = addSource(path);

								specifiers.forEach(({imported, local}) => {
									// Babel 8 allows string names: import { "a-b" as c } from "d"
									let importedName = imported && (imported.type == 'StringLiteral' ? imported.value : imported.name);
									if (!imported || (!is2015Compatible && importedName === 'default')) {
										sources.push(t.variableDeclaration("var", [
											t.variableDeclarator(t.identifier(local.name), t.identifier(importedID.name))
										]));
									} else {
										let property = /^[A-Za-z_$][\w$]*$/.test(importedName)
											? t.memberExpression(t.identifier(importedID.name), t.identifier(importedName))
											: t.memberExpression(t.identifier(importedID.name), t.stringLiteral(importedName), true);
										sources.push(t.variableDeclaration("var", [
											t.variableDeclarator(t.identifier(local.name), property)
										]));
									}
								});
							}

							path.remove();
							continue;
						}

						if (path.isExportNamedDeclaration()) {
							lastExportPath = path;
							let declaration = path.get("declaration");

							// if we are exporting a class/function/variable
							if (declaration.node) {
								hasNamedExports = true;
								if (declaration.isFunctionDeclaration()) {
									let id = declaration.node.id;
									path.replaceWithMultiple([
										declaration.node,
										buildNamedExportsAssignment(id, id)
									]);
								} else if (declaration.isClassDeclaration()) {
									let id = declaration.node.id;
									path.replaceWithMultiple([
										declaration.node,
										buildNamedExportsAssignment(id, id)
									]);
								} else if (declaration.isVariableDeclaration()) {
									let declarators = declaration.get("declarations");
									for (let decl of declarators) {
										let id = decl.get("id");

										let init = decl.get("init");
										if (!init.node) {
											init.replaceWith(t.identifier("undefined"));
										}

										if (id.isIdentifier()) {
											init.replaceWith(buildNamedExportsAssignment(id.node, init.node).expression);
										}
									}
									path.replaceWith(declaration.node);
								}
								continue;
							}

							// if we are exporting already instantiated variables
							let specifiers = path.get("specifiers");
							if (specifiers.length) {
								let nodes = [];
								let source = path.node.source;
								let importedID;
								if (source) {
									// export a from 'b';
									// 'b' is the source
									importedID = addSource(path);
								}

								for (let specifier of specifiers) {
									if (specifier.isExportSpecifier()) {
										let local = specifier.node.local;

										// if exporting from we need to modify the local lookup
										if (importedID) {
											if (local.name === 'default') {
												local = importedID;
											} else {
												local = t.memberExpression(importedID, local);
											}
										}

										// if exporting to default, its module.exports
										if (specifier.node.exported.name === 'default') {
											hasDefaultExport = true;
											nodes.push(buildExportsAssignment(local));
										} else {
											hasNamedExports = true;
											nodes.push(buildNamedExportsAssignment(specifier.node.exported, local));
										}
									}
								}

								path.replaceWithMultiple(nodes);
							}
							continue;
						}

						if (path.isExportAllDeclaration()) {
						   // export * from 'a';
						   let importedID = addSource(path);
						   let keyName = path.scope.generateUidIdentifier(importedID.name + "_key")

						   path.replaceWithMultiple(buildExportAll(importedID, keyName));
					   }
					}

					if (hasNamedExports && hasDefaultExport) {
						throw lastExportPath.buildCodeFrameError('The simple-commonjs plugin does not support both a export default and a export named in the same file. This is because the module.exports would override any export');
					}

					path.unshiftContainer("body", sources.concat(anonymousSources));
				}
			}
		}
	};
};
