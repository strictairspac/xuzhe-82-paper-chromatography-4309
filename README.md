# 洇墨课堂·纸层析斑点辨读

榆汀科学社的 5 位带教员用水和可洗水笔墨色做分色观察。学生组用不同纸条展开，助教过去直接比较尺上的毫米数，前沿长度不同就容易认错，并常把相邻斑带当成同一斑。记录员按泳道录入纸条读数，复核员算完迁移比和重叠后把可比斑点交给讲师。

## 业务模块

1. 纸条辨读台
2. 水前沿与斑带
3. 迁移比对读
4. 课堂交接

核心数据包括 同批水墨泳道、量尺斑点、参考色带档位。

## 浏览器计算

从同一铅笔起点量水前沿和斑点中心。中心迁移比 Rf 为中心距除以前沿距；带区间由中心距加减一半斑宽后同样除以前沿距。参考档按可见色系和 Rf 容差筛选，多个命中保留候选。同一水笔泳道的两斑带按交叠宽度占较窄斑带宽度的比例报重叠，边界相接不计重叠。仅比较同条件的课堂水墨纸条，数值接近只表明值得复看。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18866。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 09:15 登记同批滤纸和清水两项课堂条件。
2. 抄录色样参照条的金黄、红和蓝三档。
3. 量灰墨纸条 100 mm 前沿以及三枚斑带中心和全宽。
4. 同样量 80 mm 前沿的紫墨纸条，再用常规判读比较迁移比。
5. 换成严差复看，找出不再满足参考档的斑点。
6. 把重叠斑带和可对读的参考档交给下一节课展示。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  四个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「水前沿与斑带」的录入字段与初始样例
    controls.ts              「迁移比对读」的参数与对比方案
    analysis.ts              用溶剂前沿归一化迁移率并比较斑带重叠与参考档
  pages/                     路由页面
    Overview.vue             「纸条辨读台」的示例图与当前进度
    Records.vue              「水前沿与斑带」的维护、检索和分组筛选
    Workbench.vue            「迁移比对读」的参数调整、选样与复核结果
    Handoff.vue              「课堂交接」的历史、签发与凭证下载
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照和身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算与交接签发
    storage.ts               站点隔离存储、样例装载与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    exports.ts               创建和下载交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```
