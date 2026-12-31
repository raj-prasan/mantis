import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

type WorkspaceManifest = {
  name: string;
  version: string;
  license: string;
  engines: {
    bun: string;
  };
  dependencies: Record<string, string>;
};

const packageDir = fileURLToPath(new URL("../", import.meta.url));
const workspaceManifest = (await Bun.file(
  join(packageDir, "package.json"),
).json()) as WorkspaceManifest;
const opentuiCoreVersion = workspaceManifest.dependencies["@opentui/core"];

if (!opentuiCoreVersion) {
  throw new Error("Missing @opentui/core dependency in the CLI manifest");
}

const outputDir = join(packageDir, "out", "npm");
await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await cp(join(packageDir, "bin", "mantis"), join(outputDir, "mantis"));
await cp(join(packageDir, "dist"), join(outputDir, "dist"), {
  recursive: true,
});
await cp(join(packageDir, "README.md"), join(outputDir, "README.md"));
await cp(join(packageDir, "LICENSE"), join(outputDir, "LICENSE"));

const publishManifest = {
  name: workspaceManifest.name,
  version: workspaceManifest.version,
  license: workspaceManifest.license,
  description: "Terminal user interface for Mantis",
  repository: {
    type: "git",
    url: "git+https://github.com/raj-prasan/mantis.git",
    directory: "packages/cli",
  },
  type: "module",
  bin: {
    mantis: "mantis",
  },
  files: ["mantis", "dist/", "README.md", "LICENSE"],
  dependencies: {
    "@opentui/core": opentuiCoreVersion,
  },
  engines: workspaceManifest.engines,
  publishConfig: {
    access: "public",
  },
};

await writeFile(
  join(outputDir, "package.json"),
  `${JSON.stringify(publishManifest, null, 2)}\n`,
);
