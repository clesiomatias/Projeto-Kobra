"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const node_child_process_1 = require("node:child_process");
const path = require("node:path");
const vscode = require("vscode");
function activate(context) {
    const disposable = vscode.commands.registerCommand('kobra.run', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('Nenhum arquivo Kobra aberto');
            return;
        }
        const document = editor.document;
        if (document.languageId !== 'kobra') {
            vscode.window.showErrorMessage('Este não é um arquivo Kobra');
            return;
        }
        const filePath = document.fileName;
        const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
        const cwd = workspaceFolder ? workspaceFolder.uri.fsPath : path.dirname(filePath);
        void document.save();
        (0, node_child_process_1.execFile)('python3', ['kobra.py', filePath], { cwd, encoding: 'utf8' }, (error, stdout, stderr) => {
            if (error) {
                vscode.window.showErrorMessage(`Erro ao executar Kobra: ${error.message}`);
                return;
            }
            if (stderr) {
                vscode.window.showErrorMessage(`Erro Kobra: ${stderr}`);
                return;
            }
            const terminal = vscode.window.createTerminal('Kobra Output');
            terminal.show();
            terminal.sendText(`echo "=== Saída do Kobra ==="`);
            terminal.sendText(`echo "${stdout}"`);
        });
    });
    context.subscriptions.push(disposable);
}
function deactivate() { }
//# sourceMappingURL=extension.js.map