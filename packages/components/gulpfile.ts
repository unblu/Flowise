const { src, dest, parallel } = require('gulp')

function copyNodeIcons() {
    return src(['nodes/**/*.{jpg,png,svg}']).pipe(dest('dist/nodes'))
}

// UNBLU EXTENSION: Copy credential icons to dist directory
// Standalone credentials (like unbluApi) store their icons in the credentials directory.
// This task copies them to dist so they can be served by the server.
function copyCredentialIcons() {
    return src(['credentials/**/*.{jpg,png,svg}']).pipe(dest('dist/credentials'))
}

exports.default = parallel(copyNodeIcons, copyCredentialIcons)
