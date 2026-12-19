// Angel Live plugin: Bilibili live (public, no-login endpoints only).
// Host contract (verified against pcccccc/AngelLive main + LiveParse inline commit):
//   globalThis.LiveParsePlugin = { apiVersion: 1, getCategories, getRooms, getPlayArgs }
// Host API (verified): Host.http.request({url, method, headers, timeoutMs})
//   -> Promise<{status, headers, url, bodyText, bodyBase64}>; no fetch/XHR.
// getRooms payload keys are id (sub-category) / parentId (category) / page.

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const REFERER = "https://live.bilibili.com/";
const API = "https://api.live.bilibili.com";

async function httpGetJSON(url) {
  const res = await Host.http.request({
    url: url,
    method: "GET",
    headers: { "User-Agent": UA, Referer: REFERER, Accept: "application/json" },
    timeoutMs: 15000,
  });
  if (!res || typeof res.bodyText !== "string") {
    throw new Error("Unexpected host HTTP response for " + url);
  }
  if (res.status && (res.status < 200 || res.status >= 300)) {
    throw new Error("HTTP " + res.status + " for " + url);
  }
  return JSON.parse(res.bodyText);
}

function qs(params) {
  return Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
    .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])))
    .join("&");
}

function str(v) {
  return v === undefined || v === null ? "" : String(v);
}

async function getCategories(request) {
  const json = await httpGetJSON(API + "/room/v1/Area/getList");
  const data = (json && json.data) || [];
  const categories = [
    {
      id: "0",
      title: "推荐",
      icon: "",
      subList: [{ id: "0", parentId: "0", title: "全部直播", icon: "" }],
    },
  ];
  for (const parent of data) {
    const subList = (parent.list || []).map((sub) => ({
      id: str(sub.id),
      parentId: str(sub.parent_id || parent.id),
      title: str(sub.name),
      icon: str(sub.pic),
    }));
    categories.push({
      id: str(parent.id),
      title: str(parent.name),
      icon: "",
      subList: subList.length
        ? subList
        : [{ id: "0", parentId: str(parent.id), title: str(parent.name), icon: "" }],
    });
  }
  return categories;
}

async function getRooms(request) {
  const req = request || {};
  const page = Number(req.page) > 0 ? Number(req.page) : 1;
  const parentAreaId = str(req.parentId || "0");
  const areaId = str(req.id || "0");
  const url =
    API +
    "/room/v3/Area/getRoomList?" +
    qs({
      platform: "web",
      parent_area_id: parentAreaId,
      area_id: areaId,
      sort_type: "online",
      page: page,
      page_size: 30,
    });
  const json = await httpGetJSON(url);
  const list = (json && json.data && json.data.list) || [];
  return list.map((room) => ({
    userName: str(room.uname),
    roomTitle: str(room.title),
    roomCover: str(room.cover || room.user_cover),
    userHeadImg: str(room.face),
    liveState: "1",
    userId: str(room.uid),
    roomId: str(room.roomid),
    liveWatchedCount: str(room.online),
  }));
}

const QN_TITLES = {
  30000: "杜比",
  20000: "4K",
  10000: "原画",
  400: "蓝光",
  250: "超清",
  150: "高清",
  80: "流畅",
};

async function getPlayArgs(request) {
  const req = request || {};
  const roomId = str(req.roomId);
  if (!roomId) return [];
  const url =
    API +
    "/xlive/web-room/v2/index/getRoomPlayInfo?" +
    qs({
      room_id: roomId,
      protocol: "0,1",
      format: "0,1,2",
      codec: "0,1",
      qn: 10000,
      platform: "web",
      ptype: 8,
    });
  const json = await httpGetJSON(url);
  const playurl =
    json && json.data && json.data.playurl_info && json.data.playurl_info.playurl;
  const streams = (playurl && playurl.stream) || [];

  // Prefer HLS (http_hls) for Apple TV, then FLV (http_stream).
  const ordered = streams.slice().sort((a, b) => {
    const rank = (s) => (s.protocol_name === "http_hls" ? 0 : 1);
    return rank(a) - rank(b);
  });

  const byQn = new Map();
  for (const stream of ordered) {
    for (const format of stream.format || []) {
      for (const codec of format.codec || []) {
        const qn = Number(codec.current_qn) || 0;
        const info = (codec.url_info || [])[0];
        if (!info || !codec.base_url) continue;
        if (byQn.has(qn)) continue; // keep first (HLS preferred)
        byQn.set(qn, {
          qn: qn,
          title: QN_TITLES[qn] || String(qn),
          url: str(info.host) + str(codec.base_url) + str(info.extra),
          hints: { referer: REFERER, userAgent: UA, headers: { Referer: REFERER, "User-Agent": UA } },
        });
      }
    }
  }

  const qualitys = Array.from(byQn.values()).sort((a, b) => b.qn - a.qn);
  if (!qualitys.length) return [];
  return [
    {
      cdn: "bilibili",
      displayName: "哔哩哔哩",
      qualitys: qualitys,
    },
  ];
}

async function search(request) {
  const req = request || {};
  const keyword = str(req.keyword);
  if (!keyword) return [];
  const page = Number(req.page) > 0 ? Number(req.page) : 1;
  const url =
    "https://api.bilibili.com/x/web-interface/search/type?" +
    qs({ search_type: "live", keyword: keyword, page: page });
  const json = await httpGetJSON(url);
  const list = (json && json.data && json.data.result && json.data.result.live_room) || [];
  return list.map((room) => ({
    userName: str(room.uname).replace(/<[^>]+>/g, ""),
    roomTitle: str(room.title).replace(/<[^>]+>/g, ""),
    roomCover: str(room.cover).replace(/^\/\//, "https://"),
    userHeadImg: str(room.uface).replace(/^\/\//, "https://"),
    liveState: str(room.live_status || "1"),
    userId: str(room.uid),
    roomId: str(room.roomid),
    liveWatchedCount: str(room.online),
  }));
}

async function getLiveState(request) {
  const req = request || {};
  const roomId = str(req.roomId);
  if (!roomId) return "0";
  const json = await httpGetJSON(
    API + "/room/v1/Room/get_info?" + qs({ room_id: roomId })
  );
  const status = json && json.data && json.data.live_status;
  return status === 1 ? "1" : "0";
}

async function search(request) {
  const req = request || {};
  const keyword = str(req.keyword);
  if (!keyword) return [];
  const page = Number(req.page) > 0 ? Number(req.page) : 1;
  const url =
    "https://api.bilibili.com/x/web-interface/search/type?" +
    qs({ search_type: "live", keyword: keyword, page: page });
  const json = await httpGetJSON(url);
  const list = (json && json.data && json.data.result && json.data.result.live_room) || [];
  const clean = (v) => str(v).replace(/<[^>]+>/g, "");
  const https = (v) => str(v).replace(/^\/\//, "https://");
  return list.map((room) => ({
    userName: clean(room.uname),
    roomTitle: clean(room.title),
    roomCover: https(room.cover),
    userHeadImg: https(room.uface),
    liveState: str(room.live_status || "1"),
    userId: str(room.uid),
    roomId: str(room.roomid),
    liveWatchedCount: str(room.online),
  }));
}

async function getLiveState(request) {
  const req = request || {};
  const roomId = str(req.roomId);
  if (!roomId) return "0";
  const json = await httpGetJSON(API + "/room/v1/Room/get_info?" + qs({ room_id: roomId }));
  const status = json && json.data && json.data.live_status;
  return status === 1 ? "1" : "0";
}

globalThis.LiveParsePlugin = {
  apiVersion: 1,
  getCategories: getCategories,
  getRooms: getRooms,
  getPlayArgs: getPlayArgs,
  search: search,
  getLiveState: getLiveState,
};
