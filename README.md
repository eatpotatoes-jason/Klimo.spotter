# Klimo Spotter

**你的口袋训练搭子。记录每一组，也记住每一次坚持。**

Klimo Spotter 是一个优先适配手机的健身记录网页应用。打开即用，记录动作、重量、次数，完成一组自动开始休息计时。无需账号，训练数据保存在当前浏览器。

![Klimo Spotter 桌面首页](docs/screenshots/desktop.png)

[查看手机首页](docs/screenshots/mobile.png) · [查看手机训练记录示例](docs/screenshots/training-mobile.png)

## 已实现

- **训练记录**：上肢推、上肢拉、下肢三个起始模板，也可从空白开始自由训练。
- **动作管理**：18 个常用动作，按部位筛选、搜索，以及添加自定义动作。
- **逐组打卡**：记录重量（kg）和次数，添加或删除未完成组，支持撤销打卡。
- **组间休息**：自动开始，支持暂停、继续、增减 15 秒、跳过和提示音。
- **训练恢复**：刷新页面后继续当前训练；计时基于真实截止时间，避免后台标签页计时漂移。
- **训练历史**：回顾已完成的动作、训练时长和容量；新训练会带出同名动作上次的记录。
- **数据备份**：JSON 导出和恢复，导入前校验数据并下载当前数据的备份。
- **安装与离线**：PWA，可在 HTTPS 网站上添加到主屏幕；首次缓存完成后可离线使用。
- **响应式界面**：手机底部导航和浮动计时入口，桌面双栏训练面板。

> 模板只是方便开始记录的示例，不是个性化训练建议。重量 0 表示自重训练；训练容量为已完成组的「记录重量 × 次数」之和。单只哑铃还是总负重，请保持自己的记录口径一致。

## 本地运行

需要 Node.js 22 或更新版本。

```bash
npm ci
npm run dev
```

打开终端中显示的地址，通常是 `http://localhost:5173`。开发服务器监听局域网，可以让同一 Wi-Fi 下的手机访问终端显示的 Network 地址。安装 PWA 和离线缓存需要 HTTPS 或 localhost 安全上下文。

```bash
npm test          # 核心训练与计时逻辑
npm run test:e2e # 手机和桌面交互测试，需要已安装 Google Chrome
npm run build    # TypeScript 校验和生产构建
npm run preview  # 预览 dist/ 构建产物
```

## 部署到 GitHub Pages

仓库已提供 `.github/workflows/pages.yml`，发布源代码后可执行：

1. 在 GitHub 仓库进入 **Settings → Pages**。
2. 将 **Build and deployment → Source** 设为 **GitHub Actions**。
3. 推送到 `main`，或在 **Actions → Deploy Klimo to GitHub Pages → Run workflow** 手动运行。
4. 等待部署成功，访问 Actions 中给出的部署地址。

仓库名称和账户保持不变时，预计地址为：

```text
https://eatpotatoes-jason.github.io/Klimo.spotter/
```

**这是部署成功后才可用的地址，仓库包含部署配置不代表网站已经上线。**

工作流使用 `BASE_PATH=/Klimo.spotter/`，静态资源和 Service Worker 支持该子目录。若重命名仓库或使用自定义域名，请同步修改工作流中的 `BASE_PATH`。部署到域名根目录时，直接 `npm run build`，发布 `dist/` 即可。

## 数据与提醒

- 数据写入当前浏览器的 `localStorage`，键为 `klimo-spotter-v1`，没有后端，也不提供跨设备自动同步。
- 清理浏览器数据、使用无痕模式或更换网站域名，会影响本地记录。请定期在「设置 → 导出备份」保存 JSON 文件。
- 导入备份会替换当前记录；界面会先确认并下载当前数据的备份。
- 锁屏或浏览器在后台时，手机系统可能限制声音与振动。重新打开页面后，计时器会恢复正确剩余时间，不保证锁屏通知。
- 提示音由浏览器即时生成，不请求麦克风权限。
- 不依赖第三方字体、分析服务或 AI API。页面加载和更新会请求所在网站的静态文件，不上传训练记录。

## 代码结构

```text
src/
  App.tsx          # 训练、计划、历史、设置和交互
  model.ts         # 数据类型、输入校验、计时与训练计算
  model.test.ts    # 关键数据流程测试
  styles.css       # 手机与桌面样式
public/            # 应用图标与 PWA manifest
tests/             # Playwright 浏览器测试
vite.config.ts     # 构建、子路径与离线缓存生成
```

技术栈：React、TypeScript、Vite、Lucide Icons；Vitest 和 Playwright 用于验证。

## 后续方向

- 可保存、编辑和排序的个人训练模板。
- 按动作展示重量和次数变化。
- 可选的跨设备同步。
- 基于实际使用反馈，决定是否开发微信小程序。

欢迎提交具体问题、使用反馈和改进建议。请在 Issue 中说明复现步骤、浏览器和设备，避免附上个人训练备份。

## 许可证

项目尚未选择开源许可证。公开发布前，应由仓库所有者确定许可方式；如希望允许他人自由使用、修改与分发，可考虑 MIT 等许可证。
