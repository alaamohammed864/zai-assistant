import * as vscode from 'vscode';
import * as axios from 'axios';
// path not used

export function activate(context: vscode.ExtensionContext) {
	console.log('Z.ai Assistant is now active!');


    // Command: Ask Z.ai
    const askDisposable = vscode.commands.registerCommand('zai-assistant.ask', async () => {
        const prompt = await vscode.window.showInputBox({
            placeHolder: 'اسأل Z.ai سؤالاً...',
            prompt: 'اكتب سؤالك هنا',
            validateInput: (value: string) => value ? null : 'السؤال مطلوب'
        });

        if (!prompt) { return; }

        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'جاري الاتصال بـ Z.ai...',
            cancellable: false
        }, async () => {
            try {
                const response = await axios.default.post('https://api.z.ai/v1/chat', {
                    query: prompt
                }, {
                    headers: {
                        'Content-Type': 'application/json'
                        // أضف 'Authorization': 'Bearer YOUR_API_KEY' إذا لزم
                    },
                    timeout: 30000
                });

                const answer = response.data.answer || response.data.response || 'الرد من Z.ai';

                vscode.window.showInformationMessage(`✅ ${answer.substring(0, 100)}...`);

                // إدراج في المحرر النشط
                const editor = vscode.window.activeTextEditor;
                if (editor) {
                    editor.edit((editBuilder: vscode.TextEditorEdit) => {
                        editBuilder.insert(editor.selection.active, `\\n\\n// رد Z.ai:\\n${answer}\\n`);
                    });
                    vscode.window.showInformationMessage('تم إدراج الرد في المحرر');
                }
            } catch (error: any) {
                console.error(error);
                vscode.window.showErrorMessage(`❌ خطأ: ${error.message || 'فشل الاتصال بـ Z.ai'}`);
            }
        });
    });

    context.subscriptions.push(askDisposable);

    // Webview Sidebar
    const viewProvider = new ZaiChatProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('zaiChatView', viewProvider)
    );
}

class ZaiChatProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'zaiChatView';

    private _view?: vscode.WebviewView;
    private _messages: string[] = [];
    constructor(private readonly _extensionUri: vscode.Uri) { }

    public resolveWebviewView(webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;

        webviewView.webview.options = { 
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this._extensionUri, 'media')]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        webviewView.webview.onDidReceiveMessage((message: any) => {
            switch (message.command) {
                case 'askZai':
                    this.handleAskZai(message.prompt);
                    return;
            }
        });
    }

    private async handleAskZai(prompt: string) {
        try {
            const response = await axios.default.post('https://api.z.ai/v1/chat', {
                query: prompt
            });

            const answer = response.data.answer || response.data.response || 'الرد من Z.ai';

            this._view?.webview?.postMessage({
                command: 'zaiResponse',
                answer: answer
            });

        } catch (error) {
            this._view?.webview?.postMessage({
                command: 'zaiResponse',
                answer: 'خطأ في الاتصال'
            });
        }
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'chat.js'));
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'chat.css'));

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Z.ai Chat</title>
    <link href="${styleUri}" rel="stylesheet">
</head>
<body>
    <div class="chat-container">
        <div id="messages" class="messages"></div>
        <div class="input-area">
            <input type="text" id="messageInput" placeholder="اكتب رسالتك...">
            <button id="sendButton">إرسال</button>
        </div>
    </div>
    <script src="${scriptUri}"></script>
</body>
</html>`;
    }
}

export function deactivate() {}

