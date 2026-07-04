/* eslint-disable no-unused-vars */
const PeaceInsideDB = (function () {
  const DB_KEY = "peaceinside_db";
  const LEGACY_DB_KEY = "friendspace_db";
  const SESSION_KEY = "peaceinside_session";

  const AVATAR_COLORS = [
    "#6366f1", "#8b5cf6", "#3b82f6", "#14b8a6",
    "#22c55e", "#f97316", "#ec4899", "#ef4444",
  ];

  const CATEGORIES = ["자유", "일상", "Q&A", "정보공유", "모임"];

  const ROLE_LEVEL = {
    member: 0,
    trainee_admin: 1,
    admin: 2,
    chief_admin: 3,
    manager: 4,
    chief_manager: 5,
  };

  const ROLE_LABEL = {
    member: "회원",
    trainee_admin: "수습 관리자",
    admin: "관리자",
    chief_admin: "총괄 관리자",
    manager: "매니저",
    chief_manager: "총괄 매니저",
  };

  const STAFF_KEYS = {
    Omega: { role: "chief_manager", nickname: "총괄 매니저" },
    Alpha: { role: "manager", nickname: "매니저" },
    Beta: { role: "chief_admin", nickname: "총괄 관리자" },
    Gamma: { role: "admin", nickname: "관리자" },
    Sigma: { role: "trainee_admin", nickname: "수습 관리자" },
  };

  function defaultDb() {
    return { users: [], posts: [], comments: [], messages: [], approvalRequests: [] };
  }

  var memoryDb = null;
  var memorySession = null;
  var storageAvailable = true;

  try {
    localStorage.setItem("__peaceinside_test__", "1");
    localStorage.removeItem("__peaceinside_test__");
  } catch (e) {
    storageAvailable = false;
  }

  function readDb() {
    try {
      if (!storageAvailable) {
        if (!memoryDb) memoryDb = defaultDb();
        return migrateDb(memoryDb, false);
      }
      var raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        var legacy = localStorage.getItem(LEGACY_DB_KEY);
        if (legacy) {
          localStorage.setItem(DB_KEY, legacy);
          localStorage.removeItem(LEGACY_DB_KEY);
          raw = legacy;
        }
      }
      if (!raw) return migrateDb(defaultDb(), true);
      return migrateDb(JSON.parse(raw), true);
    } catch (e) {
      if (!memoryDb) memoryDb = defaultDb();
      return migrateDb(memoryDb, false);
    }
  }

  function migrateDb(db, persist) {
    var changed = false;
    if (!db.messages) { db.messages = []; changed = true; }
    if (!db.approvalRequests) { db.approvalRequests = []; changed = true; }
    if (!db.users) db.users = [];
    if (!db.comments) db.comments = [];
    db.users.forEach(function (u) {
      if (!u.role) { u.role = "member"; changed = true; }
      if (!u.blockedUsers) { u.blockedUsers = []; changed = true; }
      if (!u.blockedComments) { u.blockedComments = []; changed = true; }
      if (!u.warnings) { u.warnings = []; changed = true; }
      if (u.isBanned === undefined) { u.isBanned = false; changed = true; }
    });
    db.comments.forEach(function (c) {
      if (c.deleted === undefined) { c.deleted = false; changed = true; }
      if (!c.updatedAt) { c.updatedAt = c.createdAt; changed = true; }
    });
    if (db.posts) {
      db.posts.forEach(function (p) {
        if (!p.images) { p.images = []; changed = true; }
      });
    }
    memoryDb = db;
    if (persist && changed) writeDb(db);
    return db;
  }

  function writeDb(db) {
    memoryDb = db;
    if (!storageAvailable) return true;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      if (e && e.name === "QuotaExceededError") return false;
      storageAvailable = false;
      return true;
    }
  }

  function generateId() {
    return Date.now() + "-" + Math.random().toString(36).slice(2, 9);
  }

  function randomAvatarColor() {
    return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  }

  function getSessionUserId() {
    if (!storageAvailable) return memorySession;
    try {
      return sessionStorage.getItem(SESSION_KEY);
    } catch (e) {
      return memorySession;
    }
  }

  function setSessionUserId(id) {
    memorySession = id;
    if (!storageAvailable) return;
    try {
      sessionStorage.setItem(SESSION_KEY, id);
    } catch (e) {
      storageAvailable = false;
    }
  }

  function clearSession() {
    memorySession = null;
    if (!storageAvailable) return;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {
      storageAvailable = false;
    }
  }

  function getRoleLevel(role) {
    return ROLE_LEVEL[role] || 0;
  }

  function isAdminPlus(user) {
    return user && getRoleLevel(user.role) >= ROLE_LEVEL.admin;
  }

  function isStaff(user) {
    return user && getRoleLevel(user.role) >= ROLE_LEVEL.trainee_admin;
  }

  function isTraineeAdmin(user) {
    return user && user.role === "trainee_admin";
  }

  function toPublicUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      bio: user.bio || "",
      avatarColor: user.avatarColor,
      role: user.role || "member",
      roleLabel: ROLE_LABEL[user.role] || "회원",
      warnings: (user.warnings || []).length,
      isBanned: !!user.isBanned,
    };
  }

  function getUserById(id) {
    var db = readDb();
    var user = db.users.find(function (u) { return u.id === id; });
    return user ? toPublicUser(user) : null;
  }

  function getRawUser(id) {
    var db = readDb();
    return db.users.find(function (u) { return u.id === id; }) || null;
  }

  function getCurrentUser() {
    var id = getSessionUserId();
    return id ? getUserById(id) : null;
  }

  function getAdminPlusUsers() {
    var db = readDb();
    return db.users
      .filter(function (u) { return getRoleLevel(u.role) >= ROLE_LEVEL.admin; })
      .map(toPublicUser);
  }

  async function hashPassword(password) {
    var encoded = new TextEncoder().encode(password);
    var hash = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(hash))
      .map(function (b) { return b.toString(16).padStart(2, "0"); })
      .join("");
  }

  function parseStaffCredentials(username, password) {
    var userMatch = username.match(/^Manager_(Omega|Alpha|Beta|Gamma|Sigma)(_\d+)?$/);
    if (!userMatch) return null;
    var pwMatch = password.match(/^Manager_Protocol_(Omega|Alpha|Beta|Gamma|Sigma)(_\d+)?$/);
    if (!pwMatch) return null;
    if (userMatch[1] !== pwMatch[1]) return null;
    if ((userMatch[2] || "") !== (pwMatch[2] || "")) return null;
    var cfg = STAFF_KEYS[userMatch[1]];
    var suffix = userMatch[2] || "";
    return {
      username: username,
      password: password,
      role: cfg.role,
      nickname: cfg.nickname + (suffix ? " " + suffix.replace("_", "") : ""),
      staffKey: userMatch[1],
    };
  }

  async function ensureStaffAccount(staffInfo) {
    var db = readDb();
    var existing = db.users.find(function (u) { return u.username === staffInfo.username; });
    if (existing) return existing;

    var user = {
      id: generateId(),
      username: staffInfo.username,
      nickname: staffInfo.nickname,
      bio: ROLE_LABEL[staffInfo.role] + " 계정",
      avatarColor: randomAvatarColor(),
      passwordHash: await hashPassword(staffInfo.password),
      role: staffInfo.role,
      staffKey: staffInfo.staffKey,
      blockedUsers: [],
      blockedComments: [],
      warnings: [],
      isBanned: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    writeDb(db);
    return user;
  }

  async function registerUser(username, nickname, password) {
    var db = readDb();

    if (parseStaffCredentials(username, password)) {
      return { error: "운영진 계정은 회원가입이 불가합니다. 로그인을 이용해 주세요." };
    }
    if (username.length < 3 || username.length > 30) {
      return { error: "아이디는 3~30자여야 합니다." };
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return { error: "아이디는 영문, 숫자, 밑줄(_)만 사용할 수 있습니다." };
    }
    if (password.length < 4) {
      return { error: "비밀번호는 4자 이상이어야 합니다." };
    }
    if (nickname.length < 2 || nickname.length > 12) {
      return { error: "닉네임은 2~12자여야 합니다." };
    }
    if (db.users.some(function (u) { return u.username === username; })) {
      return { error: "이미 사용 중인 아이디입니다." };
    }

    var user = {
      id: generateId(),
      username: username,
      nickname: nickname,
      bio: "",
      avatarColor: randomAvatarColor(),
      passwordHash: await hashPassword(password),
      role: "member",
      blockedUsers: [],
      blockedComments: [],
      warnings: [],
      isBanned: false,
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    writeDb(db);
    setSessionUserId(user.id);
    return { user: getUserById(user.id) };
  }

  async function loginUser(username, password) {
    var staffInfo = parseStaffCredentials(username, password);
    if (staffInfo) {
      var staffUser = await ensureStaffAccount(staffInfo);
      setSessionUserId(staffUser.id);
      return { user: getUserById(staffUser.id) };
    }

    var db = readDb();
    var user = db.users.find(function (u) { return u.username === username; });
    var hash = await hashPassword(password);

    if (!user || user.passwordHash !== hash) {
      return { error: "아이디 또는 비밀번호가 올바르지 않습니다." };
    }
    if (user.isBanned) {
      return { error: "차단된 계정입니다. 운영진에게 문의해 주세요." };
    }

    setSessionUserId(user.id);
    return { user: getUserById(user.id) };
  }

  function logoutUser() {
    clearSession();
  }

  function sendMessage(msg) {
    var db = readDb();
    var message = Object.assign({ id: generateId(), read: false, createdAt: new Date().toISOString() }, msg);
    db.messages.push(message);
    writeDb(db);
    return message;
  }

  function notifyAdminPlus(senderId, subject, body, meta) {
    getAdminPlusUsers().forEach(function (admin) {
      sendMessage({
        recipientId: admin.id,
        senderId: senderId,
        type: meta.type || "approval_request",
        subject: subject,
        body: body,
        meta: meta,
      });
    });
  }

  function getUnreadMailCount(userId) {
    var db = readDb();
    return db.messages.filter(function (m) {
      return (m.recipientId === userId || m.recipientId === "all") && !m.read;
    }).length;
  }

  function getMailbox(userId) {
    var db = readDb();
    return db.messages
      .filter(function (m) { return m.recipientId === userId || m.recipientId === "all"; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })
      .map(function (m) {
        var sender = getUserById(m.senderId);
        return Object.assign({}, m, { sender: sender || { nickname: "시스템", roleLabel: "" } });
      });
  }

  function getMessageById(id, userId) {
    var db = readDb();
    var msg = db.messages.find(function (m) { return m.id === id; });
    if (!msg) return null;
    if (msg.recipientId !== userId && msg.recipientId !== "all") return null;
    var sender = getUserById(msg.senderId);
    return Object.assign({}, msg, { sender: sender || { nickname: "시스템" } });
  }

  function markMessageRead(id, userId) {
    var db = readDb();
    var msg = db.messages.find(function (m) { return m.id === id; });
    if (!msg || (msg.recipientId !== userId && msg.recipientId !== "all")) return false;
    msg.read = true;
    writeDb(db);
    return true;
  }

  function sendPersonalMail(fromId, toUsername, subject, body) {
    var db = readDb();
    var recipient = db.users.find(function (u) { return u.username === toUsername; });
    if (!recipient) return { error: "수신자를 찾을 수 없습니다." };
    sendMessage({
      recipientId: recipient.id,
      senderId: fromId,
      type: "direct",
      subject: subject,
      body: body,
    });
    return { success: true };
  }

  function sendNotice(fromId, subject, body) {
    var actor = getRawUser(fromId);
    if (!isAdminPlus(actor)) return { error: "관리자 이상만 공지를 작성할 수 있습니다." };

    var db = readDb();
    db.users.forEach(function (u) {
      sendMessage({
        recipientId: u.id,
        senderId: fromId,
        type: "notice",
        subject: subject,
        body: body,
      });
    });
    return { success: true };
  }

  function executeDeleteComment(commentId, actorId) {
    var db = readDb();
    var comment = db.comments.find(function (c) { return c.id === commentId; });
    if (!comment) return { error: "댓글을 찾을 수 없습니다." };
    comment.deleted = true;
    comment.deletedBy = actorId;
    comment.deletedAt = new Date().toISOString();
    writeDb(db);
    return { success: true };
  }

  function executeBlockUser(targetUserId, actorId, reason) {
    var db = readDb();
    var target = db.users.find(function (u) { return u.id === targetUserId; });
    if (!target) return { error: "사용자를 찾을 수 없습니다." };
    if (getRoleLevel(target.role) >= ROLE_LEVEL.admin) {
      return { error: "관리자 이상 운영진은 차단할 수 없습니다." };
    }
    target.isBanned = true;
    target.banReason = reason || "";
    target.bannedBy = actorId;
    target.bannedAt = new Date().toISOString();
    writeDb(db);

    sendMessage({
      recipientId: targetUserId,
      senderId: actorId,
      type: "system",
      subject: "계정 차단 안내",
      body: "귀하의 계정이 차단되었습니다.\n사유: " + (reason || "운영 정책 위반"),
    });
    return { success: true };
  }

  function executeWarnUser(targetUserId, actorId, reason) {
    var db = readDb();
    var target = db.users.find(function (u) { return u.id === targetUserId; });
    if (!target) return { error: "사용자를 찾을 수 없습니다." };
    target.warnings.push({
      id: generateId(),
      fromId: actorId,
      reason: reason || "운영 정책 위반",
      createdAt: new Date().toISOString(),
    });
    writeDb(db);

    sendMessage({
      recipientId: targetUserId,
      senderId: actorId,
      type: "system",
      subject: "경고 안내",
      body: "경고가 부여되었습니다.\n사유: " + (reason || "운영 정책 위반") + "\n누적 경고: " + target.warnings.length + "회",
    });
    return { success: true };
  }

  function createApprovalRequest(requesterId, type, payload, reason) {
    var db = readDb();
    var requester = getRawUser(requesterId);
    if (!requester || !isTraineeAdmin(requester)) {
      return { error: "수습 관리자만 결재 요청을 생성합니다." };
    }

    var req = {
      id: generateId(),
      requesterId: requesterId,
      type: type,
      targetUserId: payload.targetUserId || null,
      commentId: payload.commentId || null,
      reason: reason || "",
      status: "pending",
      reviewerId: null,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };
    db.approvalRequests.push(req);
    writeDb(db);

    var typeLabel = { delete_comment: "댓글 삭제", block_user: "사용자 차단", warn_user: "사용자 경고" };
    notifyAdminPlus(
      requesterId,
      "[결재 요청] " + (typeLabel[type] || type),
      requester.nickname + " 수습 관리자의 " + (typeLabel[type] || type) + " 결재 요청\n\n사유: " + reason,
      { type: "approval_request", approvalId: req.id, actionType: type }
    );
    return { success: true, request: req };
  }

  function reviewApproval(approvalId, reviewerId, approved) {
    var db = readDb();
    var reviewer = getRawUser(reviewerId);
    if (!isAdminPlus(reviewer)) return { error: "관리자 이상만 결재할 수 있습니다." };

    var req = db.approvalRequests.find(function (r) { return r.id === approvalId; });
    if (!req) return { error: "결재 요청을 찾을 수 없습니다." };
    if (req.status !== "pending") return { error: "이미 처리된 요청입니다." };

    req.status = approved ? "approved" : "rejected";
    req.reviewerId = reviewerId;
    req.reviewedAt = new Date().toISOString();
    writeDb(db);

    var resultMsg = approved ? "승인" : "거절";
    sendMessage({
      recipientId: req.requesterId,
      senderId: reviewerId,
      type: "approval_result",
      subject: "[결재 " + resultMsg + "] " + req.type,
      body: "요청하신 조치가 " + resultMsg + "되었습니다.\n사유: " + req.reason,
      meta: { approvalId: req.id, approved: approved },
    });

    if (approved) {
      if (req.type === "delete_comment") executeDeleteComment(req.commentId, reviewerId);
      else if (req.type === "block_user") executeBlockUser(req.targetUserId, reviewerId, req.reason);
      else if (req.type === "warn_user") executeWarnUser(req.targetUserId, reviewerId, req.reason);
    }
    return { success: true };
  }

  function getPendingApprovals() {
    var db = readDb();
    return db.approvalRequests
      .filter(function (r) { return r.status === "pending"; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })
      .map(function (r) {
        var requester = getUserById(r.requesterId);
        var target = r.targetUserId ? getUserById(r.targetUserId) : null;
        return Object.assign({}, r, { requester: requester, target: target });
      });
  }

  function moderateComment(actorId, action, commentId, reason) {
    var actor = getRawUser(actorId);
    var db = readDb();
    var comment = db.comments.find(function (c) { return c.id === commentId; });
    if (!comment) return { error: "댓글을 찾을 수 없습니다." };

    var isOwn = comment.authorId === actorId;

    if (action === "delete") {
      if (isOwn) return executeDeleteComment(commentId, actorId);
      if (!isStaff(actor)) return { error: "권한이 없습니다." };
      if (isTraineeAdmin(actor)) {
        return createApprovalRequest(actorId, "delete_comment", { commentId: commentId }, reason);
      }
      if (isAdminPlus(actor)) return executeDeleteComment(commentId, actorId);
    }

    if (action === "block_user") {
      if (!isStaff(actor)) return { error: "권한이 없습니다." };
      if (isTraineeAdmin(actor)) {
        return createApprovalRequest(actorId, "block_user", { targetUserId: comment.authorId, commentId: commentId }, reason);
      }
      if (isAdminPlus(actor)) return executeBlockUser(comment.authorId, actorId, reason);
    }

    if (action === "warn_user") {
      if (!isStaff(actor)) return { error: "권한이 없습니다." };
      if (isTraineeAdmin(actor)) {
        return createApprovalRequest(actorId, "warn_user", { targetUserId: comment.authorId, commentId: commentId }, reason);
      }
      if (isAdminPlus(actor)) return executeWarnUser(comment.authorId, actorId, reason);
    }

    return { error: "알 수 없는 작업입니다." };
  }

  function blockCommentForUser(userId, commentId) {
    var db = readDb();
    var user = db.users.find(function (u) { return u.id === userId; });
    if (!user) return { error: "사용자를 찾을 수 없습니다." };
    if (!user.blockedComments) user.blockedComments = [];
    if (user.blockedComments.indexOf(commentId) === -1) {
      user.blockedComments.push(commentId);
      writeDb(db);
    }
    return { success: true };
  }

  function updateComment(commentId, userId, content) {
    var db = readDb();
    var comment = db.comments.find(function (c) { return c.id === commentId; });
    if (!comment || comment.deleted) return { error: "댓글을 찾을 수 없습니다." };
    if (comment.authorId !== userId) return { error: "본인 댓글만 수정할 수 있습니다." };
    comment.content = content.trim();
    comment.updatedAt = new Date().toISOString();
    writeDb(db);
    return { success: true };
  }

  function shouldHideComment(comment, viewerId) {
    if (!viewerId) return comment.deleted;
    var viewer = getRawUser(viewerId);
    if (!viewer) return comment.deleted;

    if (viewer.blockedComments.indexOf(comment.id) !== -1) return true;
    if (viewer.blockedUsers.indexOf(comment.authorId) !== -1) return true;
    if (comment.deleted && !isStaff(viewer)) return true;
    return false;
  }

  function enrichPost(post) {
    var author = getUserById(post.authorId);
    if (!author) return null;
    var db = readDb();
    var commentCount = db.comments.filter(function (c) {
      return c.postId === post.id && !c.deleted;
    }).length;
    return Object.assign({}, post, { author: author, commentCount: commentCount });
  }

  function getPosts(category) {
    var db = readDb();
    var posts = db.posts.slice().sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    if (category && category !== "all") {
      posts = posts.filter(function (p) { return p.category === category; });
    }
    return posts.map(enrichPost).filter(Boolean);
  }

  function getPostById(id, viewerId) {
    var db = readDb();
    var post = db.posts.find(function (p) { return p.id === id; });
    if (!post) return null;
    var enriched = enrichPost(post);
    if (!enriched) return null;

    var viewer = viewerId ? getRawUser(viewerId) : null;
    var comments = db.comments
      .filter(function (c) { return c.postId === id; })
      .sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); })
      .map(function (c) {
        if (shouldHideComment(c, viewerId)) return null;
        var author = getUserById(c.authorId);
        if (!author) return null;
        return Object.assign({}, c, { author: author, isDeleted: c.deleted });
      })
      .filter(Boolean);

    return Object.assign({}, enriched, { comments: comments });
  }

  function createPost(authorId, title, content, category, images) {
    var db = readDb();
    var now = new Date().toISOString();
    var post = {
      id: generateId(),
      authorId: authorId,
      title: title.trim(),
      content: content.trim(),
      category: category,
      images: images || [],
      likes: [],
      createdAt: now,
      updatedAt: now,
    };
    db.posts.unshift(post);
    if (!writeDb(db)) {
      db.posts.shift();
      return null;
    }
    return enrichPost(post);
  }

  function createComment(postId, authorId, content) {
    var db = readDb();
    if (!db.posts.some(function (p) { return p.id === postId; })) return null;
    var author = getRawUser(authorId);
    if (!author || author.isBanned) return null;

    var comment = {
      id: generateId(),
      postId: postId,
      authorId: authorId,
      content: content.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    };
    db.comments.push(comment);
    writeDb(db);
    return Object.assign({}, comment, { author: getUserById(authorId) });
  }

  function toggleLike(postId, userId) {
    var db = readDb();
    var post = db.posts.find(function (p) { return p.id === postId; });
    if (!post) return null;
    var liked = post.likes.indexOf(userId) !== -1;
    if (liked) post.likes = post.likes.filter(function (id) { return id !== userId; });
    else post.likes.push(userId);
    writeDb(db);
    return { likes: post.likes.length, liked: !liked };
  }

  function updateProfile(userId, nickname, bio) {
    var db = readDb();
    var user = db.users.find(function (u) { return u.id === userId; });
    if (!user || nickname.length < 2 || nickname.length > 12) return null;
    user.nickname = nickname.trim();
    user.bio = bio.trim().slice(0, 100);
    writeDb(db);
    return getUserById(userId);
  }

  function getUserStats(userId) {
    var db = readDb();
    return {
      postCount: db.posts.filter(function (p) { return p.authorId === userId; }).length,
      commentCount: db.comments.filter(function (c) { return c.authorId === userId && !c.deleted; }).length,
      likeCount: db.posts.filter(function (p) { return p.authorId === userId; }).reduce(function (s, p) { return s + p.likes.length; }, 0),
    };
  }

  function getUserPosts(userId) {
    var db = readDb();
    return db.posts
      .filter(function (p) { return p.authorId === userId; })
      .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); })
      .map(enrichPost)
      .filter(Boolean);
  }

  function exportData() {
    var db = readDb();
    var blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "peaceinside-backup-" + Date.now() + ".json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importData(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var data = JSON.parse(e.target.result);
          if (!data.users || !data.posts || !data.comments) {
            reject(new Error("올바른 백업 파일이 아닙니다."));
            return;
          }
          if (!data.messages) data.messages = [];
          if (!data.approvalRequests) data.approvalRequests = [];
          writeDb(migrateDb(data));
          resolve();
        } catch (e) {
          reject(new Error("파일을 읽을 수 없습니다."));
        }
      };
      reader.onerror = function () { reject(new Error("파일 읽기 실패")); };
      reader.readAsText(file);
    });
  }

  return {
    CATEGORIES: CATEGORIES,
    ROLE_LABEL: ROLE_LABEL,
    getCurrentUser: getCurrentUser,
    getUserById: getUserById,
    isAdminPlus: isAdminPlus,
    isStaff: isStaff,
    isTraineeAdmin: isTraineeAdmin,
    registerUser: registerUser,
    loginUser: loginUser,
    logoutUser: logoutUser,
    getPosts: getPosts,
    getPostById: getPostById,
    createPost: createPost,
    createComment: createComment,
    updateComment: updateComment,
    toggleLike: toggleLike,
    updateProfile: updateProfile,
    getUserStats: getUserStats,
    getUserPosts: getUserPosts,
    moderateComment: moderateComment,
    blockCommentForUser: blockCommentForUser,
    getUnreadMailCount: getUnreadMailCount,
    getMailbox: getMailbox,
    getMessageById: getMessageById,
    markMessageRead: markMessageRead,
    sendPersonalMail: sendPersonalMail,
    sendNotice: sendNotice,
    getPendingApprovals: getPendingApprovals,
    reviewApproval: reviewApproval,
    exportData: exportData,
    importData: importData,
  };
})();

// 하위 호환
var FriendSpaceDB = PeaceInsideDB;
