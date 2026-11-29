import * as vscode from "vscode";
import { GeneratorTreeProvider, type GeneratorItem } from "./providers/GeneratorTreeProvider";
import { githubSource } from "./github";

export function activate(context: vscode.ExtensionContext) {
  const registryUrl = vscode.workspace
    .getConfiguration("xo")
    .get<string>("registryUrl", "https://api.xo.dev");

  const projectsProvider = new GeneratorTreeProvider(registryUrl, "Project");
  const featuresProvider = new GeneratorTreeProvider(registryUrl, "Feature");

  vscode.window.registerTreeDataProvider("xo.projects", projectsProvider);
  vscode.window.registerTreeDataProvider("xo.features", featuresProvider);

  context.subscriptions.push(
    vscode.commands.registerCommand("xo.refresh", () => {
      projectsProvider.refresh();
      featuresProvider.refresh();
    }),

    vscode.commands.registerCommand("xo.run", async (item?: GeneratorItem) => {
      let source: string | undefined;
      if (item) {
        source = githubSource(item.data.githubUrl) ?? undefined;
        if (!source) {
          vscode.window.showErrorMessage(`xo: can't derive a source from ${item.data.githubUrl}`);
          return;
        }
      } else {
        source = await vscode.window.showInputBox({
          prompt: "Source to run",
          placeHolder: "@github/owner/repo/path, ./local/generator, or a linked name",
        });
      }
      if (!source) return;

      // Project generators usually scaffold into a new folder.
      let dirFlag = "";
      if (item?.type === "Project") {
        const dir = await vscode.window.showInputBox({
          prompt: "Folder to create the project in (leave empty for the current folder)",
        });
        if (dir === undefined) return;
        if (dir.trim()) dirFlag = ` --dir ${JSON.stringify(dir.trim())}`;
      }

      runInTerminal(`xo ${source}${dirFlag}`);
    }),

    vscode.commands.registerCommand("xo.undo", () => runInTerminal("xo undo")),

    vscode.commands.registerCommand("xo.openSettings", () => {
      vscode.commands.executeCommand("workbench.action.openSettings", "xo");
    }),
  );
}

function runInTerminal(command: string) {
  const terminal = vscode.window.activeTerminal?.name === "xo" ? vscode.window.activeTerminal : vscode.window.createTerminal({ name: "xo" });
  terminal.show();
  terminal.sendText(command);
}

export function deactivate() {}
