// Offline unit test with mocked Host.http.request: node scripts/test_bilibili_plugin.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert";

const responses = [
  // getCategories
  { code: 0, data: [{ id: 2, name: "网游", list: [{ id: "86", parent_id: "2", name: "英雄联盟", pic: "https://i0.hdslb.com/lol.png" }] }] },
  // getRooms
  { code: 0, data: { list: [{ roomid: 123, uid: 456, uname: "主播A", title: "标题", cover: "https://i0.hdslb.com/c.jpg", face: "https://i0.hdslb.com/f.jpg", online: 7890 }] } },
  // getPlayArgs
  { code: 0, data: { playurl_info: { playurl: { stream: [
    { protocol_name: "http_stream", format: [{ format_name: "flv", codec: [{ codec_name: "avc", current_qn: 10000, base_url: "/live.flv?", url_info: [{ host: "https://flv.example.com", extra: "token=1" }] }] }] },
    { protocol_name: "http_hls", format: [{ format_name: "ts", codec: [
      { codec_name: "avc", current_qn: 10000, base_url: "/live.m3u8?", url_info: [{ host: "https://hls.example.com", extra: "token=2" }] },
      { codec_name: "avc", current_qn: 400, base_url: "/live400.m3u8?", url_info: [{ host: "https://hls.example.com", extra: "token=3" }] },
    ] }] },
  ] } } } },
];
let call = 0;
globalThis.Host = { http: { request: async () => ({ status: 200, headers: {}, url: "", bodyText: JSON.stringify(responses[call++]), bodyBase64: "" }) } };

eval(readFileSync(new URL("../plugins/bilibili/index.js", import.meta.url), "utf8"));
const plugin = globalThis.LiveParsePlugin;
assert.equal(plugin.apiVersion, 1);

const cats = await plugin.getCategories({ liveType: "my-bilibili" });
assert.equal(cats[0].title, "推荐");
assert.equal(cats[1].subList[0].id, "86");
assert.equal(cats[1].subList[0].parentId, "2");

const rooms = await plugin.getRooms({ liveType: "my-bilibili", parentId: "2", id: "86", page: 1 });
assert.equal(rooms[0].roomId, "123");
assert.equal(rooms[0].userName, "主播A");
assert.equal(rooms[0].liveWatchedCount, "7890");

const play = await plugin.getPlayArgs({ roomId: "123", userId: "456" });
assert.equal(play.length, 1);
assert.equal(play[0].qualitys.length, 2);
assert.equal(play[0].qualitys[0].qn, 10000);
assert.ok(play[0].qualitys[0].url.startsWith("https://hls.example.com/"), "HLS preferred over FLV");
assert.equal(play[0].qualitys[1].title, "蓝光");
assert.equal(play[0].qualitys[0].hints.referer, "https://live.bilibili.com/");

console.log("all plugin tests passed");
