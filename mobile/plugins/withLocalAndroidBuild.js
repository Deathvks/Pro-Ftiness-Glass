const { withAndroidManifest, withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

const ROOT_MARKER = '// [withLocalAndroidBuild]';
const APP_MARKER = '// [withLocalAndroidBuild:app]';

function addRootWindowsCmakeShortPaths(contents) {
  if (contents.includes(ROOT_MARKER)) return contents;
  const snippet = `
${ROOT_MARKER}
if (System.getProperty("os.name").toLowerCase().contains("win")) {
  subprojects { sub ->
    sub.plugins.withId("com.android.library") {
      sub.androidComponents.finalizeDsl { ext ->
        if (ext.externalNativeBuild.cmake.path != null) {
          ext.externalNativeBuild.cmake.buildStagingDirectory = new File("C:/c/" + sub.name)
          ext.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_OBJECT_PATH_MAX=245")
        }
      }
    }
  }
}
`;
  return `${contents.trimEnd()}\n${snippet}`;
}

function patchAppBuildGradle(contents) {
  let next = contents;

  if (!next.includes(APP_MARKER)) {
    const signingHeader = `${APP_MARKER}
def localSigningFile = rootProject.file("../android-signing.properties")
def localSigningProps = new Properties()
if (localSigningFile.exists()) {
    localSigningFile.withInputStream { localSigningProps.load(it) }
}
`;
    next = `${signingHeader}\n${next}`;

    next = next.replace(
      /(\s*defaultConfig\s*\{[\s\S]*?buildConfigField[^\n]*\n)/,
      `$1        if (System.getProperty("os.name").toLowerCase().contains("win")) {
            externalNativeBuild {
                cmake {
                    arguments "-DCMAKE_OBJECT_PATH_MAX=245"
                }
            }
        }
`
    );

    next = next.replace(
      /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\})/,
      `$1
        release {
            if (localSigningFile.exists() && localSigningProps.getProperty('storeFile')) {
                storeFile rootProject.file("../" + localSigningProps.getProperty('storeFile'))
                storePassword localSigningProps.getProperty('storePassword')
                keyAlias localSigningProps.getProperty('keyAlias')
                keyPassword localSigningProps.getProperty('keyPassword')
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`
    );

    next = next.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig signingConfigs.release`
    );

    next = next.replace(
      /(android\s*\{)/,
      `$1
    if (System.getProperty("os.name").toLowerCase().contains("win")) {
        externalNativeBuild {
            cmake {
                buildStagingDirectory = new File("C:/c/app")
            }
        }
    }`
    );
  }

  return next;
}

module.exports = function withLocalAndroidBuild(config) {
  config = withProjectBuildGradle(config, modConfig => {
    if (modConfig.modResults.language === 'groovy') {
      modConfig.modResults.contents = addRootWindowsCmakeShortPaths(modConfig.modResults.contents);
    }
    return modConfig;
  });

  config = withAppBuildGradle(config, modConfig => {
    if (modConfig.modResults.language === 'groovy') {
      modConfig.modResults.contents = patchAppBuildGradle(modConfig.modResults.contents);
    }
    return modConfig;
  });

  config = withAndroidManifest(config, modConfig => {
    const app = modConfig.modResults.manifest?.application?.[0];
    const mainActivity = app?.activity?.find(act => act?.$?.['android:name'] === '.MainActivity');
    if (mainActivity) {
      mainActivity['intent-filter'] = mainActivity['intent-filter'] || [];
      const hasFcmFilter = mainActivity['intent-filter'].some(filter =>
        Array.isArray(filter.action) &&
        filter.action.some(act => act?.$?.['android:name'] === 'FCM_PLUGIN_ACTIVITY')
      );
      if (!hasFcmFilter) {
        mainActivity['intent-filter'].push({
          action: [{ $: { 'android:name': 'FCM_PLUGIN_ACTIVITY' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        });
      }
    }
    return modConfig;
  });

  return config;
};
