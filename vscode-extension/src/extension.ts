import { execFile } from 'node:child_process';
import * as path from 'node:path';
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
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

        execFile('python3', ['kobra.py', filePath], { cwd, encoding: 'utf8' }, (
            error,
            stdout,
            stderr,
        ) => {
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

export function deactivate() {}