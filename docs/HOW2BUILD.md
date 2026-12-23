# How to Build the Project

This document outlines all methods for building this project from source.
Use it as a reference for the complete compilation and packaging workflow.

## Environment Requirements

### Operating System

- `Windows 10 1809` or later; **Windows 10 22H2** (or Windows 11) is recommended. Must be a ***64-bit*** operating system, as the required development tools no longer support older Windows versions.

### Integrated Development Environment (IDE)

Flash IDE - **Required** for publishing `.fla`/`.xfl` source files under `BleachVsNaruto_FlashSrc`:

- Adobe Animate 2021 (or newer compatible version)

Code IDE - Optional. Choose your preferred editor; this project also supports pure **command-line** builds:

- [IntelliJ IDEA 2024.2.6] - Requires an Ultimate Edition license for Flash/Flex plugin support.
- [Microsoft Visual Studio Code] - Requires Java 17 or newer to run the ActionScript & MXML extension.

See the [Build Requirements](#build-requirements) section for IDE plugin and SDK configuration.

### Software Development Kit (SDK)

FlexSDK - **Required** for compiling and packaging the project:

- [flex4.16.1-air51.0.1.1] - After extraction, keep the root folder name as ***flex4.16.1-air51.0.1.1***.

This FlexSDK is not a stock Adobe bundle; it merges the official Flex/AIR SDK with third-party components. See [BleachVsNaruto_FlexSDK] for build details.

### Environment Variables

**Required.** Scripts under `tools/` depend on these environment variables and will fail without them:

- `FLEX_HOME` - Full path to the FlexSDK root directory. Example: `FLEX_HOME=C:\sdk\flex4.16.1-air51.0.1.1`
- `FLASH_HOME` - Full path to the installed Adobe Animate/Flash directory (required only when running `publish.bat`). Example: `FLASH_HOME=C:\Program Files\Adobe\Adobe Animate 2021`

## Build Requirements

### Prerequisites

The minimal requirement to build this project is: `Flash IDE` (for `.fla`/`.xfl` asset publishing), `FlexSDK`, and the corresponding `Environment Variables`.
A Code IDE is optional — it improves editing and debugging experience, but is not required for compilation.

If you want to use a Code IDE, follow the setup steps below.

### IntelliJ IDEA

1. Install Plugins
    - Install [Flash/Flex] (required).
    - Search via ***File -> Settings -> Plugins*** in the built-in Marketplace.
2. Update SDK Settings
    - Right-click the ***BleachVsNaruto*** project and choose ***Open Module Settings***. In ***Project Structure***, go to ***Platform Settings -> SDKs***, click **+**, choose ***Add Flex/AIR SDK...***, select the extracted [flex4.16.1-air51.0.1.1] directory (keep the exact SDK name ***flex4.16.1-air51.0.1.1***), and click **OK**.
    - Go to ***Project Settings -> Modules***, expand ***CORE_KernelLogic***, select ***CORE_KernelLogic (lib)***, open the ***Dependencies*** tab, click the ***Flex/AIR SDK*** dropdown, and replace the red invalid ***flex4.16.1-air51.0.1.1*** entry with the newly configured valid ***flex4.16.1-air51.0.1.1***. Repeat for all remaining modules showing red warnings.
    - When completed properly, the ***Problems*** tab in ***Project Structure*** should show no SDK errors.
3. Import Asset Sync Tool
    - Go to ***File -> Manage IDE Settings -> Import Settings...***, select ***tools\idea_settings\5DPLAY_TOOLS.zip***, click **OK**, and restart IDEA when prompted.

### Visual Studio Code

1. Install Extension
    - Install [AS3, MXML, and SWF Extension Pack] (required).
    - Open Extensions with ***Ctrl + Shift + X*** and search for the extension, or run `code --install-extension bowlerhatllc.vscode-nextgenas`.
2. Configure SDK Path
    - Click the gear icon in the bottom-left corner and open ***Settings*** (`Ctrl+,`).
    - Search for `as3mxml.sdk.framework`, then click **Edit in settings.json** under ***As3mxml > Sdk: Framework***.
    - Set `"as3mxml.sdk.framework"` to the absolute path of your extracted FlexSDK using escaped backslashes `\\`, for example: `"as3mxml.sdk.framework": "C:\\sdk\\flex4.16.1-air51.0.1.1"`.

## Building the Project

Before building, make sure git submodules are initialized (`git submodule update --init --recursive`) and `TagAssets` have been overlaid onto the project directory.

### Obtaining TagAssets

- [BleachVsNaruto_TagAssets] - Download the precompiled binary assets matching the target release tag.
- Go to the [tags](https://github.com/5DPLAY-Game-Studio/BleachVsNaruto_TagAssets/tags) page, choose the tag matching your repository [tags](https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/tags), and extract its contents over the project root directory.

`TagAssets` only contains closed-source precompiled binaries (`.swf` files); it does **not** include compiled outputs for the open-source files in `BleachVsNaruto_FlashSrc`.
Therefore, you must compile the Flash sources locally to generate the missing SWF/SWC files (essential: skipping this step causes main compilation to fail due to missing artifacts).

Before running any build, compile and publish the Flash assets using Adobe Animate/Flash:

- Run `tools\script\publish.bat`. This invokes your installed Adobe Animate/Flash to batch-publish `.fla`/`.xfl` files under `BleachVsNaruto_FlashSrc`.

### Command-Line Build

This project supports minimal command-line compilation without an IDE. Once prerequisites are satisfied:

- Run `tools\script\build.bat`. This invokes FlexSDK tools (`compc`, `amxmlc`, `adt`) to compile all libraries, sync assets, and build/package the shells, reporting any compilation errors.

### IntelliJ IDEA

- Click ***Build -> Build Project*** or press ***Ctrl + F9***.

### Visual Studio Code

- Click ***Terminal -> Run Build Task...*** or press ***Ctrl + Shift + B***.

## Debugging the Project

### IntelliJ IDEA

- Click ***Run -> Debug...*** or press ***Alt + Shift + F9***, select ***SHELL_Dev***, and wait for compilation to complete to start debugging.

### Visual Studio Code

- Click ***Run -> Start Debugging*** or press ***F5***. By default, this builds and launches ***SHELL_Dev*** in debug mode.

[IntelliJ IDEA 2024.2.6]: https://download.jetbrains.com/idea/ideaIU-2024.2.6.exe
[flex4.16.1-air51.0.1.1]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto_FlexSDK/releases/download/flex4.16.1-air51.0.1.1/flex4.16.1-air51.0.1.1.rar
[BleachVsNaruto_FlexSDK]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto_FlexSDK
[Flash/Flex]: https://plugins.jetbrains.com/plugin/14508-flash-flex
[BleachVsNaruto_TagAssets]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto_TagAssets
[Microsoft Visual Studio Code]: https://code.visualstudio.com/sha/download?build=stable&os=win32-x64-user
[README]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto_FlexSDK/blob/master/README.md
[AS3, MXML, and SWF Extension Pack]: https://marketplace.visualstudio.com/items?itemName=bowlerhatllc.vscode-nextgenas
