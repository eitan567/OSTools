export default {
 serverExternalPackages:['sharp','yauzl','yazl','ssh2','google-auth-library'],
 devIndicators:false,outputFileTracingRoot:import.meta.dirname,
 outputFileTracingExcludes:{'/*':['./data/**/*','./desktop/src-tauri/target/**/*','./desktop/node_modules/**/*']},
 experimental:{cpus:1,webpackBuildWorker:false}
}
