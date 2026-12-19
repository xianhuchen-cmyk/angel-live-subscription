# B站直播插件（Angel Live）

首个试点插件。目标功能（按顺序实现与验收）：

1. 分类：直播分区两级列表。
2. 房间列表：按分区分页，封面、标题、主播、在线人数、直播状态。
3. 播放：按房间号解析多清晰度播放地址（优先 HLS，FLV 兜底），返回 Angel Live 协议要求的 qualitys 结构。
4. 搜索与房间状态：第二批。
5. 弹幕：最后做（WebSocket 长连接 + token），不阻塞首版上线。

## 数据接口（公开接口，免登录为前提）

- 分区：`GET https://api.live.bilibili.com/room/v1/Area/getList`
- 房间列表：`GET https://api.live.bilibili.com/room/v3/Area/getRoomList`（parent_area_id / area_id / page / page_size）
- 播放信息：`GET https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo`（room_id / protocol=0,1 / format=0,1,2 / codec=0,1 / qn / platform=web）；真实地址由 `playurl_info.playurl.stream[].format[].codec[]` 的 `url_info[].host + base_url + url_info[].extra` 拼接。
- 房间信息：`GET https://api.live.bilibili.com/xlive/web-room/v1/index/getInfoByRoom`

注意：以上为非官方公开接口，字段与风控可能变化；插件内要做容错（单字段缺失不整页失败）、限速与缓存，不绕过登录/付费/地区限制，不内置任何 Cookie。

## 待协议核对后确定

- manifest 文件名与字段、JS 入口文件名与函数签名、宿主注入的网络 API 名称。
- 插件 ID、图标、最低宿主版本（目标兼容 Angel Live 2.0.0）。
