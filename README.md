<p align = "center">
<a href  = "https://bvn-sports.com/"><img src = "title.png" /></a>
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
<a href = "https://www.douyin.com/user/MS4wLjABAAAAJ2UeSAz7T6qx7XSSL70IgfuMsZZaxOIvPIL3Zdvmk8rSAoBfNfngGx7Zy2jFSnYj">Douyin</a> |
<a href = "https://mp.weixin.qq.com/mp/profile_ext?action=home&__biz=Mzg4ODE1MjgyNw==">WeChat Official Account</a> |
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

English | [English (docs)](docs/README_en.md) | [日本語](docs/README_ja.md) | [한국어](docs/README_ko.md) | [Tiếng Việt](docs/README_vi.md)

**Bleach vs Naruto** is a fan-made, new-concept tactical fighting game created by **jian** and **5DPLAY Game Studio**.

Here, you can push your execution and reaction speed to the limit, or take charge as your team's core tactician and enjoy outsmarting your opponent.

## Table of Contents <!-- omit in toc -->

- [Project Status](#project-status)
- [Download Binary Game](#download-binary-game)
- [Changelog](#changelog)
- [How to Build from Source](#how-to-build-from-source)
- [Project Structure](#project-structure)
- [License](#license)
- [Contributing](#contributing)
- [Translation](#translation)
- [Follow Us](#follow-us)

## Project Status

**Bleach vs Naruto** is written in ***ActionScript 3.0***. Platform support status:

- [x] Windows
- [ ] Windows on ARM
- [ ] macOS
- [ ] Linux
- [ ] HarmonyOS
- [x] Android
- [ ] iOS

The current major version is 3.7. We are actively working on updates, though it has not yet reached our final target. If you encounter any issues, please report them via the issue tracker (or any of our official team contact channels).

> [!WARNING]
> This project is currently in **Alpha**. Development pushes are temporarily managed directly by the project lead. Once the project reaches **Beta**, the workflow will transition to **Fork - Branch - Commit - Pull - Pull Request**.

## Download Binary Game

If you only want the playable binary release and do not care about building the project from source, please download it from the game's official social media channels. This repository is intended for developers.

## Changelog

For a detailed history of changes, see [CHANGELOG.md](docs/CHANGELOG.md).

## How to Build from Source

To compile the project from source, follow [HOW2BUILD.md](docs/HOW2BUILD.md).

If you are new to this repository, we recommend starting with the `master` branch, which is generally more stable.

## Project Structure

- `BleachVsNaruto_FlashSrc` - Source files (`.fla` or `.xfl`) for required compiled binary assets (`.swf` / `.swc`)
- `CORE_Components` - Interactive Animate components
- `CORE_KernelLogic` - Core game logic
- `CORE_Shared` - Public external interfaces and shared contracts
- `CORE_Utils` - Shared project utilities
- `LIB_KyoLib` - Personal utility library written by **jian**
- `LIB_Other` - Third-party and auxiliary libraries
- `SHELL_Dev` - Developer testing shell
- `SHELL_Mob` - Mobile runtime shell
- `SHELL_Pc` - PC runtime shell
- `shared` - Shared game assets and library outputs
- `tools` - Build, publish, and helper toolset

## License

**Bleach vs Naruto** is licensed under [GPL-3.0]. Please read and understand the terms before using or distributing the code:

- This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
- This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.
- You should have received a copy of the GNU General Public License along with this program. If not, see <http://www.gnu.org/licenses>.

## Contributing

**Bleach vs Naruto** welcomes submissions and contributions from everyone.

Everyone in the 5DPLAY community is expected to follow the project's Code of Conduct.

Thanks goes to these wonderful people ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/raionchanqwq"><img src="https://avatars.githubusercontent.com/u/214450127?v=4?s=100" width="100px;" alt="raionchanqwq"/><br /><sub><b>raionchanqwq</b></sub></a><br /><a href="https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/commits?author=raionchanqwq" title="Documentation">📖</a> <a href="#translation-raionchanqwq" title="Translation">🌍</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind are welcome!

## Translation

Building this project relies on the dedication of every contributor. Many international players have also helped localize the game, and we sincerely appreciate their efforts.

Translator credits:

- `Simplified Chinese` - 5DPLAY
- `English` - MeleeWaluigi, Waffles.7z
- `Japanese` - raionchanqwq

## Follow Us

[![Twitter:5Dplay](https://img.shields.io/twitter/follow/5Dplay)](https://x.com/5DPLAY) [![BiliBili:5DPLAY](https://badgen.net/badge/BiliBili/5DPLAY/)](https://space.bilibili.com/1340107883)

[GPL-3.0]: https://www.gnu.org/licenses/gpl-3.0.html
