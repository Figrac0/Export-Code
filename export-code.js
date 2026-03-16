const fs = require("fs");
const path = require("path");
const os = require("os");
const readline = require("readline");
const { spawnSync } = require("child_process");

const SCRIPT_DIR = __dirname;
const COPY_WARN_SIZE_MB = 8;

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});

function ask(question) {
    return new Promise((resolve) => {
        rl.question(question, (answer) => resolve(answer.trim()));
    });
}

function normalizePath(p) {
    return path.normalize(p).toLowerCase();
}

function unique(arr) {
    return [...new Set(arr)];
}

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function repeat(char, count) {
    return new Array(count + 1).join(char);
}

const AUTO_EXCLUDED_DIRS = new Set([
    "node_modules",
    ".git",
    ".svn",
    ".hg",
    ".idea",
    ".vscode",
    ".next",
    ".nuxt",
    "dist",
    "build",
    "coverage",
    "out",
    "target",
    "bin",
    "obj",
    ".gradle",
    ".mvn",
    ".m2",
    ".m2repo",
    ".turbo",
    ".cache",
    ".sass-cache",
    ".parcel-cache",
    ".expo",
    ".vercel",
    ".angular",
    ".firebase",
    "vendor",
    "__pycache__",
    ".pytest_cache",
    ".venv",
    "venv",
    "env",
    ".tox",
    ".serverless",
    ".aws-sam",
    ".terraform",
    ".history",
    ".yarn",
    ".pnpm-store",
    ".npm",
    ".sonar",
    ".scannerwork",
    ".DS_Store",
]);

const AUTO_EXCLUDED_FILES = new Set([
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "bun.lockb",
    ".DS_Store",
    "Thumbs.db",
    "npm-debug.log",
    "yarn-error.log",
    "pnpm-debug.log",
]);

const SECRET_FILENAMES = new Set([
    ".env",
    ".env.local",
    ".env.development.local",
    ".env.test.local",
    ".env.production.local",
    ".env.development",
    ".env.production",
    ".env.test",
    "application-secret.yml",
    "application-secret.yaml",
    "secrets.json",
    "secrets.yml",
    "secrets.yaml",
    "id_rsa",
    "id_dsa",
    "id_ed25519",
    "keystore.jks",
    "keystore.p12",
]);

const SECRET_EXTENSIONS = new Set([
    ".pem",
    ".key",
    ".crt",
    ".p12",
    ".pfx",
    ".jks",
    ".keystore",
]);

const EXACT_TEXT_FILENAMES = new Set([
    "Dockerfile",
    "dockerfile",
    ".gitignore",
    ".dockerignore",
    ".editorconfig",
    ".npmrc",
    ".nvmrc",
    ".prettierrc",
    ".prettierignore",
    ".eslintignore",
    ".eslintrc",
    ".eslintrc.json",
    ".eslintrc.js",
    ".eslintrc.cjs",
    ".eslintrc.yaml",
    ".eslintrc.yml",
    ".stylelintrc",
    ".babelrc",
    ".gitattributes",
    "README",
    "README.md",
    "README.txt",
    "pom.xml",
    "mvnw",
    "mvnw.cmd",
    "gradlew",
    "gradlew.bat",
    "Makefile",
    "Jenkinsfile",
    "Procfile",
    "package.json",
    "tsconfig.json",
    "vite.config.js",
    "vite.config.ts",
    "next.config.js",
    "next.config.mjs",
    "docker-compose.yml",
    "docker-compose.yaml",
    "compose.yml",
    "compose.yaml",
]);

const TEXT_EXTENSIONS = new Set([
    ".js",
    ".cjs",
    ".mjs",
    ".ts",
    ".tsx",
    ".jsx",
    ".java",
    ".kt",
    ".kts",
    ".py",
    ".php",
    ".cs",
    ".go",
    ".rb",
    ".rs",
    ".c",
    ".h",
    ".cpp",
    ".hpp",
    ".swift",
    ".scala",
    ".sql",
    ".sh",
    ".bash",
    ".zsh",
    ".ps1",
    ".bat",
    ".cmd",
    ".json",
    ".xml",
    ".yml",
    ".yaml",
    ".properties",
    ".toml",
    ".ini",
    ".conf",
    ".config",
    ".gradle",
    ".md",
    ".txt",
    ".html",
    ".htm",
    ".css",
    ".scss",
    ".sass",
    ".less",
    ".vue",
    ".svelte",
]);

const BINARY_EXTENSIONS = new Set([
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".bmp",
    ".ico",
    ".svg",
    ".pdf",
    ".zip",
    ".rar",
    ".7z",
    ".tar",
    ".gz",
    ".jar",
    ".war",
    ".exe",
    ".dll",
    ".so",
    ".dylib",
    ".woff",
    ".woff2",
    ".ttf",
    ".eot",
    ".otf",
    ".mp3",
    ".wav",
    ".mp4",
    ".avi",
    ".mov",
    ".mkv",
    ".class",
    ".pyc",
    ".db",
    ".sqlite",
    ".sqlite3",
    ".lock",
]);

function isSecretFile(filePath) {
    const base = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();

    if (SECRET_FILENAMES.has(base)) return true;
    if (SECRET_EXTENSIONS.has(ext)) return true;
    if (base.startsWith(".env.")) return true;

    return false;
}

function isLikelyTextFile(filePath) {
    const base = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();

    if (EXACT_TEXT_FILENAMES.has(base)) return true;
    if (BINARY_EXTENSIONS.has(ext)) return false;
    if (TEXT_EXTENSIONS.has(ext)) return true;

    return false;
}

function canReadUtf8(filePath) {
    try {
        const buf = fs.readFileSync(filePath);
        if (buf.includes(0)) return false;
        return true;
    } catch {
        return false;
    }
}

function toRelativeUnix(rootPath, fullPath) {
    return path.relative(rootPath, fullPath).replace(/\\/g, "/");
}

function buildTree(rootPath, customExcludedPaths) {
    const lines = [];
    const normalizedExcludes = new Set(
        customExcludedPaths.map((p) => normalizePath(p)),
    );

    function shouldSkip(fullPath, dirent) {
        const base = path.basename(fullPath);
        const normalized = normalizePath(fullPath);

        for (const ex of normalizedExcludes) {
            if (
                normalized === ex ||
                normalized.startsWith(ex + path.sep.toLowerCase())
            ) {
                return true;
            }
        }

        if (dirent.isDirectory() && AUTO_EXCLUDED_DIRS.has(base)) return true;
        if (dirent.isFile() && AUTO_EXCLUDED_FILES.has(base)) return true;
        if (dirent.isFile() && isSecretFile(fullPath)) return true;

        return false;
    }

    function walk(dir, prefix = "") {
        let children = [];
        try {
            children = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
            return;
        }

        children = children
            .filter((d) => !shouldSkip(path.join(dir, d.name), d))
            .sort((a, b) => {
                const ad = a.isDirectory() ? 0 : 1;
                const bd = b.isDirectory() ? 0 : 1;
                if (ad !== bd) return ad - bd;
                return a.name.localeCompare(b.name, "ru");
            });

        children.forEach((child, index) => {
            const fullPath = path.join(dir, child.name);
            const isLast = index === children.length - 1;
            const connector = isLast ? "└── " : "├── ";

            lines.push(prefix + connector + child.name);

            if (child.isDirectory()) {
                walk(fullPath, prefix + (isLast ? "    " : "│   "));
            }
        });
    }

    lines.push(path.basename(rootPath));
    walk(rootPath);

    return lines.join(os.EOL);
}

function createCollector() {
    return {
        files: [],
        skippedAuto: [],
        skippedCustom: [],
        skippedSecret: [],
        skippedBinary: [],
        skippedUnreadable: [],
        totalBytes: 0,
        extStats: {},
    };
}

function walkProject(rootPath, customExcludedPaths) {
    const result = createCollector();
    const normalizedCustom = customExcludedPaths.map((p) => normalizePath(p));

    function isCustomExcluded(fullPath) {
        const normalized = normalizePath(fullPath);
        return normalizedCustom.some(
            (ex) =>
                normalized === ex ||
                normalized.startsWith(ex + path.sep.toLowerCase()),
        );
    }

    function visit(dir) {
        let entries = [];
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (error) {
            result.skippedUnreadable.push(
                `${toRelativeUnix(rootPath, dir)} [${error.message}]`,
            );
            return;
        }

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            const relPath = toRelativeUnix(rootPath, fullPath);
            const base = path.basename(fullPath);

            if (isCustomExcluded(fullPath)) {
                result.skippedCustom.push(relPath);
                continue;
            }

            if (entry.isDirectory()) {
                if (AUTO_EXCLUDED_DIRS.has(base)) {
                    result.skippedAuto.push(relPath);
                    continue;
                }
                visit(fullPath);
                continue;
            }

            if (!entry.isFile()) {
                continue;
            }

            if (AUTO_EXCLUDED_FILES.has(base)) {
                result.skippedAuto.push(relPath);
                continue;
            }

            if (isSecretFile(fullPath)) {
                result.skippedSecret.push(relPath);
                continue;
            }

            if (!isLikelyTextFile(fullPath)) {
                result.skippedBinary.push(relPath);
                continue;
            }

            if (!canReadUtf8(fullPath)) {
                result.skippedUnreadable.push(relPath);
                continue;
            }

            let stat;
            try {
                stat = fs.statSync(fullPath);
            } catch {
                result.skippedUnreadable.push(relPath);
                continue;
            }

            const ext = path.extname(fullPath).toLowerCase() || "[no_ext]";
            result.extStats[ext] = (result.extStats[ext] || 0) + 1;
            result.totalBytes += stat.size;
            result.files.push(fullPath);
        }
    }

    visit(rootPath);
    result.files.sort((a, b) => a.localeCompare(b, "ru"));
    return result;
}

function buildSummary(rootPath, scanResult) {
    const extEntries = Object.entries(scanResult.extStats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15);

    const lines = [
        `Корневая папка: ${rootPath}`,
        `Файлов к экспорту: ${scanResult.files.length}`,
        `Исключено автоматически: ${scanResult.skippedAuto.length}`,
        `Исключено вручную: ${scanResult.skippedCustom.length}`,
        `Исключено как секреты: ${scanResult.skippedSecret.length}`,
        `Пропущено как нерелевантные/бинарные: ${scanResult.skippedBinary.length}`,
        `Пропущено как нечитаемые: ${scanResult.skippedUnreadable.length}`,
        `Суммарный размер экспортируемых файлов: ${formatBytes(scanResult.totalBytes)}`,
        "",
        "Топ расширений:",
    ];

    if (extEntries.length === 0) {
        lines.push("  нет");
    } else {
        for (const [ext, count] of extEntries) {
            lines.push(`  ${ext}: ${count}`);
        }
    }

    lines.push("");
    lines.push("Файлы к экспорту:");
    if (scanResult.files.length === 0) {
        lines.push("  нет");
    } else {
        scanResult.files.forEach((f, i) => {
            lines.push(`  ${i + 1}. ${toRelativeUnix(rootPath, f)}`);
        });
    }

    return lines.join(os.EOL);
}

function buildPlainOutput(rootPath, files, options) {
    const parts = [];

    if (options.includeSummary) {
        parts.push("Сводка:");
        parts.push(options.summaryText);
        parts.push("");
        parts.push(repeat("=", 100));
        parts.push("");
    }

    if (options.includeTree) {
        parts.push("Дерево проекта:");
        parts.push(options.treeText);
        parts.push("");
        parts.push(repeat("=", 100));
        parts.push("");
    }

    for (const file of files) {
        const rel = toRelativeUnix(rootPath, file);
        let content = "";

        try {
            content = fs.readFileSync(file, "utf8");
        } catch (error) {
            content = `[Не удалось прочитать файл: ${error.message}]`;
        }

        parts.push("Путь до файла:");
        parts.push(rel);
        parts.push("");
        parts.push("Код:");
        parts.push(content);
        parts.push("");
        parts.push(repeat("=", 100));
        parts.push("");
    }

    return parts.join(os.EOL);
}

function tryCopyWithClip(text) {
    const result = spawnSync("clip", {
        input: text,
        shell: true,
        encoding: "utf8",
        maxBuffer: 1024 * 1024 * 200,
    });
    return result.status === 0;
}

function tryCopyWithPowerShell(text) {
    const ps = spawnSync(
        "powershell",
        [
            "-NoProfile",
            "-Command",
            "Set-Clipboard -Value ([Console]::In.ReadToEnd())",
        ],
        {
            input: text,
            encoding: "utf8",
            maxBuffer: 1024 * 1024 * 200,
        },
    );
    return ps.status === 0;
}

function copyToClipboard(text) {
    if (process.platform !== "win32") return false;
    if (tryCopyWithClip(text)) return true;
    if (tryCopyWithPowerShell(text)) return true;
    return false;
}

function makeDefaultFileName(rootPath) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = [
        now.getFullYear(),
        pad(now.getMonth() + 1),
        pad(now.getDate()),
        "_",
        pad(now.getHours()),
        pad(now.getMinutes()),
        pad(now.getSeconds()),
    ].join("");

    const base = path.basename(rootPath);
    return `${base}_code_export_${stamp}.txt`;
}

async function chooseProjectPath() {
    console.log("=== Экспорт кода проекта ===");
    console.log("");
    const manual = await ask("Введите путь к папке проекта: ");
    return path.resolve(manual);
}

async function chooseMode() {
    console.log("");
    console.log("Режимы:");
    console.log("copy  - скопировать в буфер обмена");
    console.log("file  - сохранить в файл");
    console.log("both  - и сохранить в файл, и скопировать в буфер");
    console.log("");

    while (true) {
        const mode = (
            await ask("Введите режим (copy / file / both): ")
        ).toLowerCase();

        if (["copy", "file", "both"].includes(mode)) {
            return mode;
        }
    }
}

async function askYesNo(question, defaultValue = true) {
    const suffix = defaultValue ? " [Y/n]: " : " [y/N]: ";
    const answer = (await ask(question + suffix)).toLowerCase();

    if (!answer) return defaultValue;
    if (["y", "yes", "д", "да"].includes(answer)) return true;
    if (["n", "no", "н", "нет"].includes(answer)) return false;
    return defaultValue;
}

function getManualExcludeCandidates(rootPath) {
    let entries = [];

    try {
        entries = fs.readdirSync(rootPath, { withFileTypes: true });
    } catch {
        return [];
    }

    return entries
        .filter((entry) => {
            const fullPath = path.join(rootPath, entry.name);
            const base = entry.name;

            if (entry.isDirectory() && AUTO_EXCLUDED_DIRS.has(base))
                return false;
            if (entry.isFile() && AUTO_EXCLUDED_FILES.has(base)) return false;
            if (entry.isFile() && isSecretFile(fullPath)) return false;

            return true;
        })
        .sort((a, b) => {
            const ad = a.isDirectory() ? 0 : 1;
            const bd = b.isDirectory() ? 0 : 1;
            if (ad !== bd) return ad - bd;
            return a.name.localeCompare(b.name, "ru");
        })
        .map((entry, index) => ({
            index: index + 1,
            name: entry.name,
            fullPath: path.join(rootPath, entry.name),
            type: entry.isDirectory() ? "dir" : "file",
        }));
}

async function collectCustomExclusions(rootPath) {
    console.log("");
    console.log(
        "Автоматически исключаются типовые служебные папки, lock-файлы, бинарники и секреты.",
    );
    console.log("");

    const needCustom = await askYesNo(
        "Хотите вручную исключить свои папки или файлы?",
        false,
    );

    if (!needCustom) return [];

    const candidates = getManualExcludeCandidates(rootPath);

    if (candidates.length === 0) {
        console.log("Нет доступных элементов для ручного исключения.");
        return [];
    }

    console.log("");
    console.log("Элементы верхнего уровня, которые можно исключить:");
    for (const item of candidates) {
        const label = item.type === "dir" ? "[папка]" : "[файл]";
        console.log(`${item.index}. ${label} ${item.name}`);
    }

    console.log("");
    console.log("Вводи номера по одному.");
    console.log("Например: 1");
    console.log("Чтобы закончить - просто нажми Enter на пустой строке.");
    console.log("");

    const selectedIndexes = new Set();

    while (true) {
        const input = await ask("Номер для исключения: ");

        if (!input) break;

        const num = Number(input);

        if (!Number.isInteger(num)) {
            console.log("Нужно ввести номер.");
            continue;
        }

        const found = candidates.find((item) => item.index === num);

        if (!found) {
            console.log("Такого номера нет.");
            continue;
        }

        if (selectedIndexes.has(num)) {
            console.log("Этот элемент уже добавлен.");
            continue;
        }

        selectedIndexes.add(num);
        console.log(`Добавлено исключение: ${found.name}`);
    }

    const result = candidates
        .filter((item) => selectedIndexes.has(item.index))
        .map((item) => item.fullPath);

    return unique(result);
}

async function chooseOutputFileName(rootPath) {
    const defaultName = makeDefaultFileName(rootPath);
    const answer = await ask(
        `Введите имя файла или Enter для "${defaultName}": `,
    );
    return answer || defaultName;
}

async function main() {
    try {
        const rootPath = await chooseProjectPath();

        if (!fs.existsSync(rootPath)) {
            console.log("Ошибка: указанная папка не существует.");
            process.exit(1);
        }

        if (!fs.statSync(rootPath).isDirectory()) {
            console.log("Ошибка: указан путь не к папке.");
            process.exit(1);
        }

        const mode = await chooseMode();
        const includeTree = await askYesNo(
            "Добавить дерево проекта в начало экспорта?",
            true,
        );
        const includeSummary = await askYesNo(
            "Добавить сводку по проекту?",
            true,
        );

        const customExcludedPaths = await collectCustomExclusions(rootPath);

        console.log("");
        console.log("Сканирование проекта...");
        const scanResult = walkProject(rootPath, customExcludedPaths);

        if (scanResult.files.length === 0) {
            console.log("Подходящих файлов для экспорта не найдено.");
            process.exit(0);
        }

        const summaryText = buildSummary(rootPath, scanResult);
        const treeText = includeTree
            ? buildTree(rootPath, customExcludedPaths)
            : "";

        console.log("");
        console.log("=== Предпросмотр ===");
        console.log(summaryText);
        console.log("");

        const continueExport = await askYesNo("Продолжить экспорт?", true);

        if (!continueExport) {
            console.log("Операция отменена.");
            process.exit(0);
        }

        const output = buildPlainOutput(rootPath, scanResult.files, {
            includeSummary,
            includeTree,
            summaryText,
            treeText,
        });

        if (mode === "file" || mode === "both") {
            const fileName = await chooseOutputFileName(rootPath);
            const outputPath = path.join(SCRIPT_DIR, fileName);

            fs.writeFileSync(outputPath, output, "utf8");
            console.log(`Файл сохранён: ${outputPath}`);
        }

        if (mode === "copy" || mode === "both") {
            const sizeMb = Buffer.byteLength(output, "utf8") / (1024 * 1024);

            if (sizeMb > COPY_WARN_SIZE_MB) {
                console.log(
                    `Предупреждение: размер текста ${sizeMb.toFixed(2)} MB. Буфер обмена может сработать нестабильно.`,
                );

                const stillCopy = await askYesNo(
                    "Попробовать скопировать в буфер обмена?",
                    true,
                );

                if (stillCopy) {
                    const ok = copyToClipboard(output);
                    console.log(
                        ok
                            ? "Текст скопирован в буфер обмена."
                            : "Не удалось скопировать в буфер обмена.",
                    );
                }
            } else {
                const ok = copyToClipboard(output);
                console.log(
                    ok
                        ? "Текст скопирован в буфер обмена."
                        : "Не удалось скопировать в буфер обмена.",
                );
            }
        }

        console.log("");
        console.log("Готово.");
        console.log(`Экспортировано файлов: ${scanResult.files.length}`);
        console.log(
            `Итоговый размер текста: ${formatBytes(Buffer.byteLength(output, "utf8"))}`,
        );
    } catch (error) {
        console.log("Ошибка выполнения:");
        console.log(error && error.message ? error.message : String(error));
        process.exit(1);
    } finally {
        rl.close();
    }
}

main();
