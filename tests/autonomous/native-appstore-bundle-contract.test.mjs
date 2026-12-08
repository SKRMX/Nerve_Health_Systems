import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import test from "node:test";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const ios = join(root, "native-ios");

test("App Store bundle declares all iPad orientations and a native launch storyboard", () => {
  for (const name of ["ReleaseInfo.plist", "DevInfo.plist"]) {
    const plist = readFileSync(join(ios, "NERVE", name), "utf8");
    assert.match(plist, /<key>UILaunchStoryboardName<\/key>\s*<string>LaunchScreen<\/string>/);
    assert.match(plist, /<key>UISupportedInterfaceOrientations~ipad<\/key>/);
    assert.match(plist, /<key>UISupportedInterfaceOrientations<\/key>/);
    assert.match(plist, /UIInterfaceOrientationPortraitUpsideDown/);
    assert.match(plist, /UIInterfaceOrientationLandscapeLeft/);
    assert.match(plist, /UIInterfaceOrientationLandscapeRight/);
  }
  const storyboard = join(ios, "NERVE", "LaunchScreen.storyboard");
  assert.equal(existsSync(storyboard), true);
  const xml = readFileSync(storyboard, "utf8");
  assert.match(xml, /launchScreen="YES"/);
  assert.match(xml, /initialViewController=/);
  const project = readFileSync(join(ios, "NERVE.xcodeproj", "project.pbxproj"), "utf8");
  assert.match(project, /LaunchScreen.storyboard in Resources/);
  const buildVersions = [...project.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => Number(m[1]));
  assert.ok(buildVersions.length >= 2 && buildVersions.every((n) => n >= 7));
});
