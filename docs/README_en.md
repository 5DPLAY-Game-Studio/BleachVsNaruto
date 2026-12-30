<p align = "center">
<a href  = "https://bvn-sports.com/"><img src = "../title.png" /></a>
</p>

<p align = "center">
<img src = "https://img.shields.io/github/stars/5DPLAY-Game-Studio/BleachVsNaruto" />
<img src = "https://img.shields.io/github/forks/5DPLAY-Game-Studio/BleachVsNaruto" />
<img src = "https://img.shields.io/github/followers/5DPLAY-Game-Studio" />
<br />
<img src = "https://img.shields.io/github/contributors/5DPLAY-Game-Studio/BleachVsNaruto" />
<img src = "https://img.shields.io/github/created-at/5DPLAY-Game-Studio/BleachVsNaruto" />
<img src = "https://img.shields.io/github/license/5DPLAY-Game-Studio/BleachVsNaruto" />
<br />
<img src = "https://img.shields.io/github/languages/top/5DPLAY-Game-Studio/BleachVsNaruto" />
<img src = "https://img.shields.io/github/v/tag/5DPLAY-Game-Studio/BleachVsNaruto" />
<br />
<strong>
<a href = "https://bvn-sports.com/">Website</a> |
<a href = "https://space.bilibili.com/1340107883">BiliBili</a> |
<a href = "https://www.douyin.com/user/MS4wLjABAAAAJ2UeSAz7T6qx7XSSL70IgfuMsZZaxOIvPIL3Zdvmk8rSAoBfNfngGx7Zy2jFSnYj">TikTok</a> |
<a href = "https://x.com/5Dplay">X (Twitter)</a>
</strong>
</p>

## ⭐ Star History <!-- omit in toc -->

<a href = "https://www.star-history.com/?repos=5DPLAY-Game-Studio%2FBleachVsNaruto%2C5DPLAY-Game-Studio%2FBleachVsNaruto_FlashSrc&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=5DPLAY-Game-Studio/BleachVsNaruto%2C5DPLAY-Game-Studio/BleachVsNaruto_FlashSrc&type=date&theme=dark&legend=top-left&sealed_token=5PdYLnVElVxZLskOWKxw9s5dkGyx5_pp1_tvPat9t1gXtCNG1mjnOUq4PJhYlsupXUTTUkZau4XgKXV6KMKF7A8ICpxMIzN1YU2sKE2-KCGWTQeBINYsQA" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=5DPLAY-Game-Studio/BleachVsNaruto%2C5DPLAY-Game-Studio/BleachVsNaruto_FlashSrc&type=date&legend=top-left&sealed_token=5PdYLnVElVxZLskOWKxw9s5dkGyx5_pp1_tvPat9t1gXtCNG1mjnOUq4PJhYlsupXUTTUkZau4XgKXV6KMKF7A8ICpxMIzN1YU2sKE2-KCGWTQeBINYsQA" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=5DPLAY-Game-Studio/BleachVsNaruto%2C5DPLAY-Game-Studio/BleachVsNaruto_FlashSrc&type=date&legend=top-left&sealed_token=5PdYLnVElVxZLskOWKxw9s5dkGyx5_pp1_tvPat9t1gXtCNG1mjnOUq4PJhYlsupXUTTUkZau4XgKXV6KMKF7A8ICpxMIzN1YU2sKE2-KCGWTQeBINYsQA" />
 </picture>
</a>

# Bleach vs Naruto <!-- omit in toc -->

[简体中文](../README.md) | English | [日本語](README_ja.md) | [한국인](README_ko.md) | [Tiếng Việt](README_vi.md) | [Español](README_es.md)

**Bleach vs Naruto** is a new concept strategy fighting game developed by **剑jian** and its production team **5DPLAY Game Studio**.

Here, you can challenge the limits of your own operation and reaction, or you can experience the pleasure of strategizing as the core decision-maker of the team.

## Catalog <!-- omit in toc -->

- [Project Status](#project-status)
- [Download Binary Game](#download-binary-game)
- [Changelog](#changelog)
- [How to build from source](#how-to-build-from-source)
- [Engineering Structure](#engineering-structure)
- [License](#license)
- [Contribute](#contribute)
- [Translate](#translate)
- [Follow us](#follow-us)

## Project Status

**Bleach vs Naruto** is written in ***ActionScript 3.0***. Currently supported platforms are as follows:

- [x] Windows
- [ ] Windows on ARM
- [ ] Mac OS
- [ ] Linux
- [ ] Harmony OS
- [x] Android
- [ ] iOS

The current major version is 3.7, and we are working on updating it, but it is not yet ideal. If you have any issues, please report them in the issue tracker (or any other contact method that can reach our team).

> [!WARNING]
> The project is currently in the **Alpha** state, and the development work will be directly controlled and pushed by the project leader for the time being. When the project development progress reaches the **Beta** stage, the development workflow will be transformed into the **Fork - Branch - Commit - Pull - Pull Request** mode.

## Download Binary Game

If you only care about the binary files of this project and don't care how the game project is built, you should go to the official social media account of the game to get it. This page is only for developers.

## Changelog

For a detailed change log of this project, see the [CHANGELOG.md](CHANGELOG.md) file.

## How to build from source

To build this program from source, you should read the [HOW2BUILD.md](HOW2BUILD.md) file as a guide.

If you are new to this project, we recommend using the `master` branch, as its features are generally more stable.

## Engineering Structure

- `BleachVsNaruto_FlashSrc` - Source files (extension: fla or xfl) of the required binary files (extension: swf)
- `CORE_Components` - Game interactive components
- `CORE_KernelLogic` - Game core logic
- `CORE_Shared` - Game external public interface
- `CORE_Utils` - A collection of common utilities for some games
- `LIB_KyoLib` - Personal library written by game author **剑jian**
- `LIB_Other` - Other libraries
- `SHELL_Dev` - Functional shell for developers
- `SHELL_Mob` - Functional shell running on mobile devices
- `SHELL_Pc` - Functional shell running on PC
- `shared` - Game Shared Resource Library
- `tools` - Engineering toolset

## License

**Bleach vs Naruto** uses [GPL-3.0] as the engineering development license. You should know and fully understand the license content in advance:

- This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
- This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU General Public License for more details.
- You should have received a copy of the GNU General Public License along with this program.  If not, see  <http://www.gnu.org/licenses> .

## Contribute

**Bleach vs Naruto** Submissions and contributions from everyone are welcome.

The entire 5DPLAY community should abide by the code of conduct followed by this project itself.

Thanks goes to these wonderful people ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/raionchanqwq"><img src="https://avatars.githubusercontent.com/u/214450127?v=4&size=100" width="100px" height="100px" alt="ライオンちゃん"/><br /><sub><b>ライオンちゃん</b></sub></a><br /><a href="https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/commits?author=raionchanqwq" title="Documentation">📖</a> <a href="#translation-raionchanqwq" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/1Ray0"><img src="https://avatars.githubusercontent.com/u/187482510?v=4&size=100" width="100px" height="100px" alt="Ray1"/><br /><sub><b>Ray1</b></sub></a><br /><a href="https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues?q=author%3A1Ray0" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/TheGhostNameless"><img src="https://avatars.githubusercontent.com/u/242888819?v=4&size=100" width="100px" height="100px" alt="Ghost_Nameless"/><br /><sub><b>Ghost_Nameless</b></sub></a><br /><a href="#translation-TheGhostNameless" title="Translation">🌍</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!

## Translate

The establishment of the project is inseparable from the hard work of every member. In terms of international promotion, there are quite a few foreign players helping us with the localization process. I would like to sincerely thank these people for their efforts.

The following is a list of translators who contributed:

- `简体中文` - 5DPLAY
- `English` - MeleeWaluigi, Waffles.7z
- `日本語` - ライオンちゃん
- `Español` - Ghost_Nameless

## Follow us

[![Twitter:5Dplay](https://img.shields.io/twitter/follow/5Dplay)](https://x.com/5DPLAY) [![BiliBili:死神VS火影吧](https://badgen.net/badge/BiliBili/死神VS火影吧/)](https://space.bilibili.com/1340107883)

[GPL-3.0]: https://www.gnu.org/licenses/gpl-3.0.html
