# Export Code

A small CLI utility for exporting source code from a project into one plain text file or directly into the clipboard.

The tool is designed for cases where you need to quickly collect the readable code from a project without manually opening and copying files one by one.

Typical use cases:
- send project code to an LLM for bug analysis or refactoring suggestions
- share a compact text snapshot of a project with teammates
- prepare code for review, discussion, or documentation
- export only relevant text files while skipping heavy, generated, binary, and sensitive files

## What this tool does

`export-code.js` scans a project folder, filters files, builds an optional project tree and summary, then produces a plain text export that contains:
- project summary
- project tree
- file paths
- full file contents

The result can be:
- copied to the clipboard
- saved into a `.txt` file
- both copied and saved

## Main features

- interactive CLI flow
- export code from any selected project folder
- save output to file, clipboard, or both
- optional project tree in the export
- optional project summary in the export
- automatic exclusion of common service/build folders
- automatic exclusion of lock files and junk files
- automatic exclusion of secret files and key material
- automatic skipping of binary and unreadable files
- manual exclusion of top-level files and folders before export
- file statistics by extension
- total export size calculation
- readable plain text output for easy sharing with LLMs or teammates

## Why this project is useful

When working with LLMs, code review, debugging, or remote collaboration, the slowest part is often collecting the relevant code in one place.

This tool removes that manual step.

Instead of copying files one by one, you point the script to a project folder, select what to include, and get a single ready-to-share text output.

This is especially useful for:
- debugging sessions
- architecture reviews
- quick handoff between developers
- AI-assisted code analysis
- preparing code context for prompt-based workflows

## How it works

The script performs the following steps:

1. asks for the project folder path
2. asks how to export:
   - `copy`
   - `file`
   - `both`
3. asks whether to include:
   - project tree
   - summary
4. optionally allows manual exclusion of top-level files/folders
5. scans the project
6. filters files based on predefined rules
7. shows a preview summary
8. asks for confirmation
9. builds a final plain text export
10. saves and/or copies the result

## Real CLI example

Below is a real example of how the script works in the terminal.

```text
=== Экспорт кода проекта ===

Введите путь к папке проекта: D:\Уник\microservices\Spring_Cloud_Config_Server_1\user-service

Режимы:
copy  - скопировать в буфер обмена
file  - сохранить в файл
both  - и сохранить в файл, и скопировать в буфер

Введите режим (copy / file / both): copy
Добавить дерево проекта в начало экспорта? [Y/n]: y
Добавить сводку по проекту? [Y/n]: y

Автоматически исключаются типовые служебные папки, lock-файлы, бинарники и секреты.

Хотите вручную исключить свои папки или файлы? [y/N]: y

Элементы верхнего уровня, которые можно исключить:
1. [папка] src
2. [файл] .gitattributes
3. [файл] .gitignore
4. [файл] Dockerfile
5. [файл] HELP.md
6. [файл] mvnw
7. [файл] mvnw.cmd
8. [файл] pom.xml

Вводи номера по одному.
Например: 1
Чтобы закончить - просто нажми Enter на пустой строке.

Номер для исключения: 5
Добавлено исключение: HELP.md
Номер для исключения:

Сканирование проекта...

=== Предпросмотр ===
Корневая папка: D:\Уник\microservices\Spring_Cloud_Config_Server_1\user-service
Файлов к экспорту: 22
Исключено автоматически: 4
Исключено вручную: 1
Исключено как секреты: 0
Пропущено как нерелевантные/бинарные: 0
Пропущено как нечитаемые: 0
Суммарный размер экспортируемых файлов: 38.47 KB

Топ расширений:
  .java: 14
  [no_ext]: 4
  .cmd: 1
  .xml: 1
  .yml: 1
  .sql: 1

Файлы к экспорту:
  1. .gitattributes
  2. .gitignore
  3. Dockerfile
  4. mvnw
  5. mvnw.cmd
  6. pom.xml
  7. src/main/java/com/unik/user_service/client/CompanyClient.java
  8. src/main/java/com/unik/user_service/controller/UserController.java
  9. src/main/java/com/unik/user_service/domain/UserEntity.java
  10. src/main/java/com/unik/user_service/dto/UserCreateRequest.java
  11. src/main/java/com/unik/user_service/dto/UserResponse.java
  12. src/main/java/com/unik/user_service/dto/UserUpdateRequest.java
  13. src/main/java/com/unik/user_service/error/EntityNotFoundException.java
  14. src/main/java/com/unik/user_service/error/ErrorResponse.java
  15. src/main/java/com/unik/user_service/error/GlobalExceptionHandler.java
  16. src/main/java/com/unik/user_service/repo/UserRepository.java
  17. src/main/java/com/unik/user_service/service/UserService.java
  18. src/main/java/com/unik/user_service/ServiceInfoController.java
  19. src/main/java/com/unik/UserServiceApplication.java
  20. src/main/resources/application.yml
  21. src/main/resources/db/migration/V1__create_users.sql
  22. src/test/java/com/unik/user_service/UserServiceApplicationTests.java

Продолжить экспорт? [Y/n]:
Текст скопирован в буфер обмена.

Готово.
Экспортировано файлов: 22
Итоговый размер текста: 46.66 KB
Press any key to continue . . .
```


### Usually skipped

Examples:

- images
- archives
- fonts
- executables
- media files
- compiled artifacts
- databases
- lock/binary files

## Manual exclusions

Before export, the tool can show top-level files and folders that are still eligible for export.

You can manually exclude any of them by entering their numbers one by one.

This is useful when:

- you want to skip documentation
- you want to export only `src`
- you want to ignore temporary folders
- you want a smaller LLM prompt context

## Clipboard support

On Windows, the script can copy the final output directly into the clipboard.

It tries:

- `clip`
- PowerShell `Set-Clipboard`

If the result is large, the script warns you before copying.

## Included files

### `export-code.js`

Main Node.js CLI script.

**Responsibilities:**

- prompt handling
- project scanning
- filtering logic
- tree generation
- summary generation
- plain text export generation
- file save
- clipboard copy

### `export-code.bat`

Convenience launcher for Windows.

**Responsibilities:**

- sets UTF-8 code page
- starts the Node.js script
- keeps terminal open after execution

## Requirements

- Node.js installed
- Windows recommended if you want clipboard support
- terminal / command prompt access

## Batch file setup

Update the path inside `export-code.bat`:

```batch
@echo off
chcp 65001 > nul
node "your/path/to\export-code.js"
pause
```

Replace:

```text
your/path/to\export-code.js
```

with the actual absolute path to the script.

**Example:**

```batch
@echo off
chcp 65001 > nul
node "D:\tools\export-code\export-code.js"
pause
```

## Example workflow

1. run the script
2. enter the project path
3. choose export mode:
   - copy
   - file
   - both
4. choose whether to include:
   - tree
   - summary
5. optionally exclude files/folders manually
6. review the preview
7. confirm export
8. use the generated text in:
   - ChatGPT
   - Claude
   - Gemini
   - code review
   - internal team discussion

## Example use cases

### Send code to an LLM

Export the project into one text block and paste it into an AI tool with a prompt like:

- find bugs
- suggest refactoring
- explain architecture
- improve performance
- review validation logic

### Share a code snapshot with a teammate

Generate a `.txt` export and send it in a messenger or attach it in a task.

### Prepare a compact review package

Exclude unnecessary folders and keep only the source code and config files relevant for a review.

## Notes and limitations

- clipboard copy is implemented for Windows
- very large exports may be unstable for clipboard operations
- binary files are intentionally skipped
- unreadable files are skipped
- secrets are skipped by filename or extension heuristics
- manual exclusions work on top-level items only
- the output is plain text, not a structured archive

## Possible future improvements

- support for Linux and macOS clipboard tools
- ignore patterns from `.gitignore`
- export only selected extensions
- recursive interactive include/exclude selection
- Markdown export mode
- token estimation for LLM prompts
- chunked export for very large repositories
- zip export with metadata
- GUI version

## Project goal

The goal of this project is to make code extraction fast, safe, and practical when working with LLMs, reviews, and team communication.

It is intentionally simple:

- one script
- minimal setup
- direct result
