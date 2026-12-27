# Vanguard Perimeter · 北美商业链网围栏报价演示

解压后用 Edge 或 Chrome 打开 index.html，离线即可体验。界面和导出文件均为英文，不需要账号。对外只发送演示 HTML 或视频即可，源码包留作开发使用。

## 演示顺序

1. 默认示例为 800 LF，含一扇 16 ft 双开门。4 人班组每天做 200 LF，需要 4 天。报价 24,000 美元，直接成本 18,000 美元，毛利率 25%。
2. 在 Delay test 点 +1 day。客户报价保持不变，多一天增加 1,600 美元成本，毛利率降至 18.33%。
3. 选择 Raise by $500 将报价固定在 24,500 美元，毛利率回到 20%。点 Client quote 预览，Download PDF 下载一页美式 Letter 样单。也可以在调价之前点 Client quote，再用 Review bid 和 Approve exception 模拟例外审批。修改输入后审批失效。
4. 选择 Edit rates 调整单价、埋柱用料、工时、差旅和毛利规则。USD 与 CAD 只切换标注，需输入相应货币的单价。Auto price 按基准成本重算，固定报价时更改成本只影响毛利。Reset 恢复示例。
5. Job sheets 中的 Cost breakdown 含内部成本。Crew sheet 只含施工所需的数量与规格。两者可分别导出 Excel 或 CSV。给最终业主看报价时只分享客户 PDF。演示网页本身可查看全部计算参数。

## 假设与边界

- 虚构公司、客户、价格、生产率和比例。立面为典型局部示意。按单段直线、可选居中门、整天施工估算。链网用量扣除门洞，拆除按整段长度。混凝土按每柱设定袋数计。材料费率中的网片按 6 ft 和 9 ga 为基准，高度按比例计算，11 ga 示例单价取 85%。实际工程需替换为承包商的规则并核对现场条件。
- 施工日产量包含门的作业。通勤按每天一个往返，外宿按全程一个往返、每两人一间、比施工日少一晚、按人天补贴。变动成本按日累计，金额按分计算。毛利率为报价减所计成本后除以报价，未估算企业净利。样单不含税。
- 页面只在浏览器中计算。刷新后重置。审批只演示操作顺序，无身份验证、线上签字或共享数据。客户 PDF 中的地界及管线核查列为待办。样单无约束力。无上传、收款或发信功能。

## 开发

在解压后的根目录运行以下命令，生成 dist/index.html。根目录 index.html 是打包时的离线副本。发布到静态站点时只需上传生成的 HTML 文件。

    npm ci
    npm run check
    npm test
    npm run build

src/model.ts 负责成本和报价逻辑，src/FenceScene.tsx 负责立面图，src/proposal.ts 和 src/sheets.ts 分别生成 PDF 与 Excel。单元测试覆盖 4,608 组组合及边界案例。

可选浏览器验收需要 Microsoft Edge 和 Python 包 playwright、pdfminer.six、openpyxl。构建后运行 python tests/browser.py。运行脚本会在 tests 中生成临时样单与截图。

可选视频录制脚本 tests/clip.cjs 使用 Microsoft Edge 和 Node 版 Playwright。构建后执行 npm install --no-save playwright，再执行 node tests/clip.cjs。输出在 tests/clip.mp4。

字体与相关许可见 THIRD-PARTY.txt 和 src/fonts/OFL.txt。
