# 更新日志

本项目的所有重要变更都将会记录在此文件中。

## [3.7.0.0.12032026_alpha] - 2026-12-03

### 新增

- BaseGameSprite 增加血量比例 getter 并替换等价表达式。
- GameLogger 按级别与分类输出统一行格式。
- 为命令行构建增加 SHELL_Mob 的编译与 APK 发布。
- 增加角色调用主程序接口中转层，用于兼容旧版实现方案。
- 增加辅助调用主程序接口中转层，用于兼容旧版实现方案。

### 更改

- 重构 confirm inputter mission selector JoyStick Keyboard rocker ScreenRotator 等拼写错误问题。
- 镜头坐标按像素提交 scrollRect，避免缓动每帧重绘场景。
- 输入查询直接调用接口方法，去掉 rest 与 apply 的每帧分配。
- 按类名缓存 effect.swf 声音，避免每次受击新建 Sound 。
- 相同 className 共用特效帧位图，并释放比较产生的临时位图。
- 将 KO 的暂停、镜头和慢放收到结束控制器。
- 抽出三处当前攻击判定收集到 HitAreaUtil 。
- 抽出朝向矩形换算到 HitAreaUtil.toWorldRect 。
- 抽出按名取判定包围盒到 HitAreaUtil.getCheckHitRect 。
- 抽出帧判定扫描到 HitAreaUtil.findHitArea 。
- 抽出返回主菜单确认框到 GameUI.confirmBackMenu 。
- 抽出三段气槽缩放到 QiBarScale 。
- 血条比例改用 KyoMath.fixRange 限制范围。
- 停止子影片改为调用 KyoDisplayUtils.stopAllMovieClips 。
- 业务代码裸 trace 改为带分类日志。
- 重构 option default arcade fadeIn fadeOut dragging Logger device specialSkill initSpecialEffect hitting defense isDefenseing empty 等拼写错误问题。
- 重构 BigmapCloud volume hitter enemy enemies action loadSuccess folder applyG getCurrentSelects toggleChildren continuing destroy isFirstRun unused 等拼写错误问题。
- 语言包改为扁平键，并让日志文案对齐 GameLogger 。
- 画质档位 GameQuality 迁入共享模块。
- 输入槽位 GameInputType 迁入共享模块。
- 界面 SWF 改为从 assets/ui 载入当前域，不再嵌入 SwfLib 。
- 界面图片改为从 assets/ui/bitmap 外部加载，去掉 Embed 。
- 界面音效改为从 assets/sounds 按类名加载，不再引用 sound.swc 。
- 重构 banKai _accelerometer loadSuccess successBack InsideBar InsideFzBar 等拼写错误问题。

### 修复

- 修复在特殊目录下（如带空格，特殊符号 '&' 等），编译和构建失败的问题。
- 字体每次登记都写回字距，避免偶发菜单英文变疏。
- 修复调试面板在主窗拖动过程中跟随移动失效的 BUG 。
- 发布根路径改为 UTF-8，避免 FLfile 截成盘符后扫完整盘。

### 移除

- 移除不再使用的 assets 目录。

## [3.7.0.0.10292026_alpha] - 2026-10-29

### 新增

- 增加 Bullet 的 onHit 参数，支持延迟调用关联方法。

### 更改

- 重构 select.xml 文件为 select.json 文件。
- 重构角色包架构，将集中的 fighter 解构减弱拆解为小包模式。
- 优化多语言加载字体流程，且增加多语言加载失败或无对应键值时使用 zh_CN 作为兜底显示。
- 优化加强了游戏 MVC 设计模式。

### 修复

- 修复在高于等于 2024.2 版本的 IDEA 中，进行调试时输出乱码的错误。

### 移除

- 移除废弃的 salect.xml 文件及其职责。
- 移除重复的 cancel.png 素材及其引用。

## [3.7.0.0.08312026_alpha] - 2026-08-31

### 新增

- 增加选取游戏 Sprite 实体并展开详细属性（可修改、锁定）的功能。
- 增加练习模式中展示输入按键历史的功能。

### 更改

- 重构优化多处性能问题。
- 优化语言选择页面卡顿问题。
- 迁移合并多处冗余设计。

### 修复

- 强化修复加载界面偶现加载失败后，计数器仍自增 1 的 BUG。
- 修复所有错误的 **initialize** 拼写。
- 修复偶现的初始化加载字体失败。

## [3.7.0.0.08112026_alpha] - 2026-08-11

### 新增

- 新增 AsDoc 构建脚本 `asdoc.bat`。
- 新增完善的 *$effect_ctrler* 组件。

### 更改

- 更新所有错误的 **destory** 拼写到 **destroy**。
- 更新优化残影与发光效果的缓存实现。
- 更新优化库方法，减少重复项，必要的进行委托，并将可抽离的方法抽离成独立工具类，可合并的合并到 **LIB_KyoLib** 模块。

### 修复

- 修正 **LIB_KyoLib** 模块错误的 公开 API 拼写。

### 移除

- 移除所有的 INCLUDE 实现。
- 移除 *GetElement* 与 *SetElement* 全局函数。
- 移除所有静态纯工具类的构造方法。

## [3.7.0.0.07232026_alpha] - 2026-07-23

### 新增

- 新增命令行构建脚本 `build.bat` 与命令行发布脚本 `publish.bat`。

### 更改

- 独立 LIB_Other 库，作为子模块引入，使其不再与本工程关联，而是单独维护。
- 更改了新的 FPS 显示，使其支持精确小数显示。
- 更新 feathersui-openfl 库到 1.3.1 版本。
- 重构 GithubUtils 类功能。
- 重构 AGENTS 提示规则，拆分功能，并将其特化为专属 AI 读取应用的配置以加速 AI 阅读理解。

### 修复

- 修复加载界面偶现加载失败后，计数器仍自增 1 的 BUG

## [3.7.0.0.05252026_alpha] - 2026-05-25

### 更改

- 重构 RunCheatCode 方法的逻辑实现，抽离与优化关键逻辑。

### 修复

- 修复未对 STAGE 全局变量进行初始化的问题。
- 修复重新进入主菜单时，偶现无法响应键盘的 BUG。
- [#13] 修复BUG: 闯关模式失败后的选择是否继续续关页面，聚光灯下的角色消失的问题。
- 修复BUG: 修复 闯关选人图像未进行重置 的问题，体现在选完小队 3v3 后，进入 1v1 后会在 UI 展示相关界面显示为 1v3，但实际还是 1v1 的问题。

## [3.7.0.0.05212026_alpha] - 2026-05-21

### 新增

- 新增 [AGENTS.md](../AGENTS.md) 文件以帮助 AI 助理理解项目。

### 更改

- 重构 Format 方法的实现。
- 优化 ClassUtils 类中的 continuousAccess 方法实现。

### 修复

- 修复与完善 debug_mob 脚本问题。
- 修复 `tools/script` 下脚本无默认语言问题，现在若未找到匹配语言，默认显示英文。

### 移除

- 移除手机端检查更新路径。

## [3.7.0.0.04232026_alpha] - 2026-04-23

### 更改

- 独立 LIB_KyoLib 库，作为子模块引入，使其不再与本工程关联，而是单独维护。
- 将 SHELL_Dev 模块从 Web 类型转为 Application 类型。Web 类型功能已不再满足当下需求。

## [3.7.0.0.01152026_alpha] - 2026-01-15

### 新增

- 新增 VSCode 工程支持
- 新增游戏版本检查

### 更改

- 重构 CORE_Shared 模块功能

## [3.7.0.0.01062026_alpha] - 2026-01-06

### 更改

- 重构资源库 SWC 组件的库链接名称

### 修复

- 修复 LIB_KyoLib 库中没有对无声卡驱动设备的处理的 BUG
- 修复在调试模式下，未启用高级遥测功能造成的测试卡顿，现已启用

## [3.7.0.0.08242025_alpha] - 2025-08-24

### 更改

- 更新库 [as3corelib](https://github.com/mikechambers/as3corelib/tree/24c6c16aecbf0d8fcc043ae671e689b0d4b4c559) 到最新版本

### 修复

- 修复误删除的条件判断逻辑，导致 P2 玩家始终变色

### 移除

- 移除 FlashBuilder 工程支持，现仅支持使用 IntelliJ IDEA 进行编译

## [3.7.0.0.07062025_alpha] - 2025-07-06

### 新增

- 新增开发调试版左下角新增当前提交哈希
- 增加哈希文本点击后可复制哈希值功能
- 类 GameRunFighterGroup 增加 getter currentFighterId，用于获取当前场上角色的 ID
- 类 GameRunFighterGroup 增加 getter  currentAssisterId，用于获取当前场上辅助的 ID
- 类 MCUtils 增加方法 changeSpColor，用于更改游戏 Sprite 颜色，默认绿色偏移 -85
- 类 GameRunDataVO 增加属性 isSameFighter，用于判断当前场景下是否是相同人物
- 类 GameRunDataVO 增加属性 isSameAssister，用于判断当前场景下是否是相同人物
- 增加 P2 相同辅助变色逻辑
- 增加 P2 相同角色下释放独立道具的变色逻辑
- 增加 P2 相同角色下释放飞行道具的变色逻辑
- 增加 P2 相同角色下释放跟随效果的变色逻辑

### 更改

- 忽略调用 stop 方法时产生的 2029 错误
- 将 FighterMain 的 colorTransform 属性提出到所有 IGameSprite 实例
- 重构 P2 变色逻辑，增加小队模式下的变色支持
- 重构变色逻辑，将分散在各处的变色逻辑统一整合到类 MCUtils.autoChangeSpColor 方法中

### 修复

- 修复游戏中处于连续震动状态时，强制返回主界面再次开局后，屏幕震动未结束的 BUG
- 修复死神方角色在释放灵压爆发被动技能的时候，在聚能动画出来后，灵压爆发动画出现前返回主界面，此时再次开局发现灵压爆发动画继续播放的 BUG
- 修复小队模式闯关胜利后，如果己方第一个人物未被击败，奖励分失效的 BUG

## [3.7.0.0.07032025_alpha] - 2025-07-03

### 新增

- 类 FighterVO 增加属性 hasWarning，用于控制选人时是否显示警告图标提示需要注意
- 增加使用必杀时，游戏地图会变暗的效果

### 更改

- HarmanSDK 由 50.2.4.1 升级到 51.0.1.1
- 更新默认 UI 界面画质和游戏界面画质为 StageQuality.LOW

### 修复

- 修复手机模式下，在语言选择页面缺少触屏操作逻辑的 BUG
- 修复手机模式下设置页面滑动到最底端时坐标计算错误的 BUG
- 修复调用 addGameSprite/addGameSpriteAt 后，游戏元件出现慢放的 BUG

## [3.7.0.0.06302025_alpha] - 2025-06-30

### 新增

- 类 HitVO增加 targetApplyG 参数，用于此次伤害命中对手后，控制对手是否受到重力效果

## [3.7.0.0.06122025_alpha] - 2025-06-12

### 新增

- 类 HitVO 增加 customEffect 参数，值：{customMcCls: mc_cls, customSndCls: snd_cls, ...}

## [3.7.0.0.05072025_alpha] - 2025-05-07

### 修复

- 修复 小队模式，选择完辅助后卡住的 BUG

## [3.7.0.0.04162025_alpha] - 2025-04-16

### 新增

- 制作组界面加入对于 GreenHD 的 Grimm 感谢
- 制作组页面增加当前提交哈希
- 增加 显示判定面 功能

### 修复

- 修复 是否显示血量开关设置 未在手机版生效的 BUG
- 修复 是否显示血量开关设置 未在 PC 版生效的 BUG

## [3.7.0.0.04092025_alpha] - 2025-04-09

### 新增

- 设置新增 是否显示血量开关

### 更改

- 更改设置画质对于实际 PC 端的表现
- 更新 LIB_Kyo 库的 greensock 版本

### 移除

- 移除默认菜单的更多游戏

## [3.7.0.0.04072025_alpha] - 2025-04-07

### 更改

- 当处于无双模式下时，对话框样式始终为无双样式

### 修复

- 修复手机版菜单页面滑动手感

### 移除

- 移除手机版菜单的更多游戏

## [3.7.0.0.03082025_alpha] - 2025-03-08

### 修复

- 修复手机版制作组页面文字排版问题
- 修复携带有 ...args 参数的全局函数在互相引用时产生的引用错误

## [3.7.0.0.03032025_alpha] - 2025-03-03

### 新增

- 手机版观战模式

## [3.7.0.0.02122025_alpha] - 2025-02-12

### 新增

- 初始化 CORE_Components 模块

## [3.7.0.0.12212024_alpha] - 2024-12-21

### 更改

- 重构功能：当防御时受到破防伤害后，削减耐力从固定 90 点改为 90%

### 修复

- 修复当处于刚身状态防御时，仍会被攻击破防的问题

## [3.7.0.0.12052024_alpha] - 2024-12-05

### 新增

- 初始化 SHELL_Mob 模块

## [3.7.0.0.11252024_alpha] - 2024-11-25

### 新增

- 新增 SHELL_Pc 的 FlashBuilder 工程支持

### 修复

- 修复没有调用所选语言的默认字体的问题

## [3.7.0.0.11192024_alpha] - 2024-11-19

### 新增

- 新增 取消保存当前设置 功能

### 更改

- 更改 SHELL_Pc 默认画质为低画质

### 修复

- 修复遍历字典算法错误导致的类型转换失败问题
- 修复 ui/fight 文件的变量声明问题

## [3.7.0.0.11132024_alpha] - 2024-11-13

### 更改

- 更新制作组名单
- 重构主菜单选项按钮的排列方式

### 修复

- 修复 AI 不防御辅助的问题（临时解决）
- 修复 SHELL_Pc 的 无双模式 未在主界面的问题

## [3.7.0.0.11112024_alpha] - 2024-11-11

### 修复

- [#3] 修复BUG: 创建AI时，AI等级引用不正确的问题
- [#4] 修复BUG: 小队模式下，1p选择顺序选择完之前去选2p顺序报空指针异常的问题

## [3.7.0.0.10222024_alpha] - 2024-10-22

### 新增

- 新增 FlashBuilder 工程支持
- 新增 观战电脑 模式

### 更改

- 重构部分资源格式，从 xml 文件转为 json 文件
- 更改额外选人框颜色为红色
- 重构 SHELL_Dev 的测试组件

## [3.7.0.0.10192024_alpha] - 2024-10-19

### 新增

- 新增旧版（3.3）以前的版本使用键盘事件相应对话框

### 更改

- 重构相关逻辑，梳理一般对话框和特殊（无双）对话框

## [3.7.0.0.10132024_alpha] - 2024-10-13

### 新增

- 游戏语言设置场景
- 初始化 LIB_PclLib 模块

### 更改

- 更改游戏加载方式，使其适应新增的语言设置场景

### 修复

- 修复当在非 MOB 模式下时，会有返回按钮的问题
- 修复设定字体时，字体效果不生效的问题

## [3.7.0.0.10062024_alpha] - 2024-10-06

### 更改

- 修改默认操作方式为经典模式
- 修改默认窗口样式为不全屏

### 移除

- 移除健康游戏忠告

## [3.7.0.0.10042024_alpha] - 2024-10-04

### 新增

- 初始化空工程
- 初始化 LIB_KyoLib 模块
- 初始化 CORE_Shared 模块
- 初始化 CORE_Utils 模块
- 初始化 CORE_KernelLogic 模块
- 初始化 SHELL_Pc 模块
- 初始化 SHELL_Dev 模块

### 更改

- 修改默认画质为低画质

### 修复

- [#1] 修复在执行构建前的资源清理时，5DPLAY_TOOLS 提供的 SyncAssets 工具只清理了 pc 通道的资源
- [#2] 修复BUG: 不存在无双模式时，声音被意外唤醒

[3.7.0.0.12032026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10292026_alpha...3.7.0.0.12032026_alpha
[3.7.0.0.10292026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08312026_alpha...3.7.0.0.10292026_alpha
[3.7.0.0.08312026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08112026_alpha...3.7.0.0.08312026_alpha
[3.7.0.0.08112026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07232026_alpha...3.7.0.0.08112026_alpha
[3.7.0.0.07232026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05252026_alpha...3.7.0.0.07232026_alpha
[3.7.0.0.05252026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05212026_alpha...3.7.0.0.05252026_alpha
[3.7.0.0.05212026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04232026_alpha...3.7.0.0.05212026_alpha
[3.7.0.0.04232026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.01152026_alpha...3.7.0.0.04232026_alpha
[3.7.0.0.01152026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.01062026_alpha...3.7.0.0.01152026_alpha
[3.7.0.0.01062026_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.08242025_alpha...3.7.0.0.01062026_alpha
[3.7.0.0.08242025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07062025_alpha...3.7.0.0.08242025_alpha
[3.7.0.0.07062025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.07032025_alpha...3.7.0.0.07062025_alpha
[3.7.0.0.07032025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.06302025_alpha...3.7.0.0.07032025_alpha
[3.7.0.0.06302025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.06122025_alpha...3.7.0.0.06302025_alpha
[3.7.0.0.06122025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.05072025_alpha...3.7.0.0.06122025_alpha
[3.7.0.0.05072025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04162025_alpha...3.7.0.0.05072025_alpha
[3.7.0.0.04162025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04092025_alpha...3.7.0.0.04162025_alpha
[3.7.0.0.04092025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.04072025_alpha...3.7.0.0.04092025_alpha
[3.7.0.0.04072025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.03082025_alpha...3.7.0.0.04072025_alpha
[3.7.0.0.03082025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.03032025_alpha...3.7.0.0.03082025_alpha
[3.7.0.0.03032025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.02122025_alpha...3.7.0.0.03032025_alpha
[3.7.0.0.02122025_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.12212024_alpha...3.7.0.0.02122025_alpha
[3.7.0.0.12212024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.12052024_alpha...3.7.0.0.12212024_alpha
[3.7.0.0.12052024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11252024_alpha...3.7.0.0.12052024_alpha
[3.7.0.0.11252024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11192024_alpha...3.7.0.0.11252024_alpha
[3.7.0.0.11192024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11132024_alpha...3.7.0.0.11192024_alpha
[3.7.0.0.11132024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.11112024_alpha...3.7.0.0.11132024_alpha
[3.7.0.0.11112024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10222024_alpha...3.7.0.0.11112024_alpha
[3.7.0.0.10222024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10192024_alpha...3.7.0.0.10222024_alpha
[3.7.0.0.10192024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10132024_alpha...3.7.0.0.10192024_alpha
[3.7.0.0.10132024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10062024_alpha...3.7.0.0.10132024_alpha
[3.7.0.0.10062024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/compare/3.7.0.0.10042024_alpha...3.7.0.0.10062024_alpha
[3.7.0.0.10042024_alpha]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/releases/tag/3.7.0.0.10042024_alpha

[#1]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/1
[#2]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/2
[#3]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/3
[#4]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/4
[#13]: https://github.com/5DPLAY-Game-Studio/BleachVsNaruto/issues/13
