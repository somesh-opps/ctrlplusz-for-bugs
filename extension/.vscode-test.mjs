import { defineConfig } from '@vscode/test-cli';
import * as fs from 'fs';

const localCodePath = '/Applications/Visual Studio Code.app/Contents/MacOS/Code';
const hasLocalCode = fs.existsSync(localCodePath);

export default defineConfig({
	files: 'out/test/**/*.test.js',
	useInstallation: hasLocalCode ? { fromPath: localCodePath } : undefined,
	launchArgs: [
		'--user-data-dir=/tmp/vsc-ud',
		'--extensions-dir=/tmp/vsc-ext'
	],
});
