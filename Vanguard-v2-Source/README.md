# Vanguard Perimeter

An English, single-page interactive quote demo built in React and TypeScript. This is a fictional business with illustrative pricing. No cloud credentials are needed. Use the bundled index.html for an offline demo.

## 中文说明

- 双击压缩包解压后的 index.html，在 Edge 或 Chrome 演示。刷新恢复默认示例。使用演示数据，不要填入或打包真实公司成本。
- 初始 12 m、2.2 m、滑移门 4 m。修改总长和高度，切换产品与 RAL 颜色，观察图纸与清单。图纸支持放大、拖动和尺寸线开关。
- 调整数量可以增加采购备件。计算出的安装量是下限。点击蓝色 Manual 标记还原单行。产品线切换会清空备件。
- 点 Pricing 中的 Test approval，将目标毛利临时调到 18%。点击 Request approval，再点 Approve quote，原本锁定的 PDF 会解锁。Restore 可恢复测试前的目标毛利。任何报价更改都会清除先前审批。
- 按折后实际毛利判断是否达到 22% 底线。经销商折扣为 7%，滑块按整数调节，最低达标目标会自动标为 28%。点刻度可直接调到该值。
- Sales view 为内部视图。Client preview 是显示模式，任何打开演示页的人都可以切回销售视图。需要隐藏成本时只给对方发导出的客户 PDF。BOM 表包含内部成本。
- 价格、客户、审批、图纸和材料均为虚构。没有登录、外部接口、在线储存、真实经理权限、收款或邮件。图纸是展开示意，转角简化为加强柱，长尺寸时会放大高度，不能直接用于制造或安装。

## Builds

Tested with Node.js 26, npm and Microsoft Edge on Windows. From the source directory, run npm ci, then choose a command.

- npm run dev serves the Next.js app locally.
- npm run standalone generates dist/index.html with bundled fonts, exporter code and licenses. No network access is necessary to operate it.
- npm run build creates out/ for static hosting at the root of a domain. Serve it over HTTP. The separate single-file build is preferable for offline viewing.
- npm run check type-checks the source. npm test runs the calculation suite.
- To repeat browser tests, install Python packages playwright, openpyxl and pdfminer.six plus Microsoft Edge. Run python tests/smoke.py after npm run standalone. For the static Next build, serve out/ and pass a local URL as the first argument. Test exports are saved under tests/qa-tmp/.

## Model

- src/fencing-catalog.ts defines sample rules and component prices in integer US cents. Three product lines share a catalogue. Gate openings consume the total span. Bays are up to two metres, with millimetre rounding distributed across bays. Extra parts do not extend the drawing.
- The end user price is total cost divided by the complement of the target margin, rounded up to a cent. A distributor receives a 7% reduction. Approval is based on the actual margin after discount. Freight is allocated across materials. Taxes are excluded. Default cost is USD 5,473 and the selling price is USD 8,420.
- src/Elevation.tsx renders every bay. src/proposal.ts and src/vector-elevation.ts translate this SVG into vector paths and selectable dimension labels on the one-page client PDF. src/bom.ts creates a real XLSX with formulas, frozen headers and separate baseline and final quantities. Shipping and installation are frozen at export.
- src/App.tsx manages the two views, interactions and simulated approvals. This is a sales demonstration. Production use requires separate server-side permissions, calculation validation, approval records, storage and customer-specific rules.

Third-party notices are included in THIRD-PARTY.txt and the font license in src/fonts/OFL.txt.
