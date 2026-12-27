# SubPulse · 本地订阅续费看板

记录各种会员、云服务器、域名、软件订阅什么时候到期、一共花多少钱。Windows 桌面软件，中文界面，**数据只存在你自己的电脑上**，不用注册账号。

![总览看板](docs/dashboard.png)

> *SubPulse is a local-first subscription and renewal tracker for Windows. The UI is in Chinese. All data stays on your own computer.*

## 功能

- **总览看板**：本月待续总额、月均和年化支出、未来 12 个月扣费预测、分类占比、付款渠道分布、临期和逾期提醒。
- **订阅台账**：搜索、按分类 / 状态 / 付款方式 / 标签筛选；点“续费”自动记一笔流水，并把下次日期顺延一个周期。
- **续费日历**：按月看每天到期的项目和金额。
- **续费流水**：历史扣费记录，可以手动补录。
- **备份和导出**：整份数据导出 / 恢复（JSON），台账和流水导出表格（CSV）。
- 支持人民币、美元、欧元、港币、日元、英镑，深色和浅色两种界面。

![订阅台账](docs/subscriptions.png)

## 下载使用

1. 到本仓库的 **Releases** 页面下载 `SubPulse-win-x64.zip`。
2. 解压到一个固定的文件夹（不要直接在压缩包里运行）。
3. 双击 `SubPulse.exe`。

程序没有购买代码签名证书，第一次打开时 Windows 可能提示“已保护你的电脑”。确认是从本仓库下载的，再点“更多信息”→“仍要运行”。

第一次打开会看到几条示例数据，在“设置与备份”里点“清空所有数据”就可以开始记自己的。

## 数据存在哪

- 存在 `SubPulse.exe` 旁边的 `data\subpulse-data.json`。换电脑时把整个文件夹拷走就行。
- 如果程序放在没有写入权限的位置（例如 `C:\Program Files`），会改存到 `%APPDATA%` 下 SubPulse 的 `data` 文件夹。
- 程序还会在 `%APPDATA%\subpulse` 留一份同样内容的缓存。想彻底删除数据，两处都要删。
- **要分享给别人，请发原始压缩包**，不要发自己打开过的文件夹，里面会有你的账。
- **升级**：先在“设置与备份”里导出 JSON 备份，关掉软件，再把新版压缩包里的 `SubPulse` 文件夹覆盖到旧的上面。压缩包里没有 `data`，不会盖掉你的账。
- 数据文件没有加密，不要在备注里写密码，也不要把 `data` 文件夹发给别人。

## 目前的限制

- 到期提醒只在**打开软件时**弹出，软件关着不会提醒。
- 汇率是内置的参考值，不会联网更新，可以在设置里自己改。
- 设置里的 SMTP 邮件、飞书 / 钉钉 / 微信 / Bark Webhook 只是预留的填写位置，**还不会真的发送**。
- 只在 Windows 11 64 位上试过。

## 从源码运行

需要 [Node.js](https://nodejs.org/) 22.12 或更高版本（自带 npm）。

```bash
npm install
npm run dev            # 浏览器里开发调试，地址 http://localhost:5178
npm run desktop:pack   # 打包桌面版，产物在 release\win-unpacked
```

注意：`npm run desktop:pack` 会重新生成 `release\win-unpacked`。如果你直接在那里面使用软件，打包前先把 `data` 文件夹拷出来。

`启动SubPulse续费看板.bat` 是用 Edge 或 Chrome 打开网页版的方式，要先执行过 `npm install`。网页版的数据存在浏览器里，和桌面版是两份。

用到的主要组件：React、Vite、Tailwind CSS、Recharts、Lucide、Electron。

## 许可

[MIT](LICENSE)：可以自由使用、修改和分发，保留版权声明即可；软件按现状提供，不承担担保责任。
