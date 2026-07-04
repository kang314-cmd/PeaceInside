(function () {
  var DB = PeaceInsideDB;
  var U = PeaceInsideUtils;

  var app = document.getElementById("app");
  var nav = document.getElementById("nav");
  var currentCategory = "all";

  function navigate(hash) {
    location.hash = hash;
  }

  function parseRoute() {
    var hash = location.hash.slice(1) || "/";
    var parts = hash.split("/").filter(Boolean);

    if (parts.length === 0) return { view: "home" };
    if (parts[0] === "login") return { view: "login" };
    if (parts[0] === "register") return { view: "register" };
    if (parts[0] === "write") return { view: "write" };
    if (parts[0] === "profile") return { view: "profile" };
    if (parts[0] === "mailbox") return parts[1] ? { view: "mail-read", id: parts[1] } : { view: "mailbox" };
    if (parts[0] === "notice") return { view: "notice-write" };
    if (parts[0] === "approvals") return { view: "approvals" };
    if (parts[0] === "post" && parts[1]) return { view: "post", id: parts[1] };
    return { view: "home" };
  }

  function showToast(msg, isError) {
    var el = document.createElement("div");
    el.className = "toast" + (isError ? " toast-error" : "");
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 2800);
  }

  function renderNav() {
    var user = DB.getCurrentUser();
    var unread = user ? DB.getUnreadMailCount(user.id) : 0;

    if (user) {
      nav.innerHTML =
        '<a href="#/write" class="btn btn-primary btn-sm">글쓰기</a>' +
        '<a href="#/mailbox" class="btn btn-secondary btn-sm mail-btn">' +
          "우편함" + (unread > 0 ? '<span class="mail-badge">' + unread + "</span>" : "") +
        "</a>" +
        (DB.isAdminPlus(user)
          ? '<a href="#/notice" class="btn btn-secondary btn-sm">공지 작성</a>' +
            '<a href="#/approvals" class="btn btn-secondary btn-sm">결재</a>'
          : "") +
        '<a href="#/profile" class="nav-user">' +
          U.avatarHtml(user, "md") +
          '<span class="name">' + U.escapeHtml(user.nickname) + U.roleBadgeHtml(user) + "</span>" +
        "</a>" +
        '<button class="btn btn-secondary btn-sm" id="logoutBtn">로그아웃</button>';

      document.getElementById("logoutBtn").addEventListener("click", function () {
        DB.logoutUser();
        render();
      });
    } else {
      nav.innerHTML =
        '<a href="#/login" class="btn btn-secondary btn-sm">로그인</a>' +
        '<a href="#/register" class="btn btn-primary btn-sm">가입하기</a>';
    }
  }

  function renderPostCard(post, user) {
    var liked = user && post.likes.indexOf(user.id) !== -1;
    return (
      '<a href="#/post/' + post.id + '" class="card post-card">' +
        '<div class="post-card-top">' + U.badgeHtml(post.category) +
          '<span class="post-date">' + U.formatDate(post.createdAt) + "</span></div>" +
        "<h2>" + U.escapeHtml(post.title) + "</h2>" +
        U.postImagesHtml(post.images, "thumb") +
        '<p class="excerpt">' + U.escapeHtml(post.content) + "</p>" +
        '<div class="post-card-footer">' +
          '<div class="author">' + U.avatarHtml(post.author) +
            '<span class="author-name">' + U.escapeHtml(post.author.nickname) + U.roleBadgeHtml(post.author) + "</span></div>" +
          '<div class="post-meta">' +
            '<span class="' + (liked ? "liked" : "") + '">♥ ' + post.likes.length + "</span>" +
            "<span>💬 " + post.commentCount + "</span></div></div></a>"
    );
  }

  function renderHome() {
    var user = DB.getCurrentUser();
    var posts = DB.getPosts(currentCategory);
    var filters = ["all"].concat(DB.CATEGORIES);

    app.innerHTML =
      '<div class="hero">' +
        '<h1>PeaceInside <span>피스인사이드</span></h1>' +
        "<p>일상, 질문, 모임 — 우리만의 공간에서 자유롭게 소통하세요.</p></div>" +
      '<div class="filters">' +
        filters.map(function (cat) {
          return '<button class="chip ' + (currentCategory === cat ? "active" : "") + '" data-cat="' + cat + '">' +
            (cat === "all" ? "전체" : cat) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="post-list">' +
        (posts.length === 0
          ? '<div class="card empty-state"><p>아직 게시글이 없어요</p><p>첫 번째 이야기를 시작해 보세요!</p></div>'
          : posts.map(function (p) { return renderPostCard(p, user); }).join("")) +
      "</div>";

    app.querySelectorAll(".chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentCategory = btn.dataset.cat;
        renderHome();
      });
    });
  }

  function renderCommentActions(c, user, postId) {
    if (!user) return "";
    var isOwn = c.authorId === user.id;
    var html = '<div class="comment-actions">';

    if (isOwn && !c.isDeleted) {
      html += '<button class="link-btn" data-action="edit" data-id="' + c.id + '">수정</button>';
      html += '<button class="link-btn danger" data-action="delete-own" data-id="' + c.id + '">삭제</button>';
    }
    if (!isOwn) {
      html += '<button class="link-btn" data-action="hide" data-id="' + c.id + '">차단(숨김)</button>';
    }
    if (DB.isStaff(user) && !isOwn) {
      html += '<button class="link-btn danger" data-action="mod-delete" data-id="' + c.id + '">삭제</button>';
      if (DB.isAdminPlus(user)) {
        html += '<button class="link-btn danger" data-action="mod-block" data-id="' + c.id + '" data-user="' + c.authorId + '">사용자 차단</button>';
        html += '<button class="link-btn warn" data-action="mod-warn" data-id="' + c.id + '" data-user="' + c.authorId + '">경고</button>';
      } else if (DB.isTraineeAdmin(user)) {
        html += '<button class="link-btn danger" data-action="req-delete" data-id="' + c.id + '">삭제 결재</button>';
        html += '<button class="link-btn danger" data-action="req-block" data-id="' + c.id + '" data-user="' + c.authorId + '">차단 결재</button>';
        html += '<button class="link-btn warn" data-action="req-warn" data-id="' + c.id + '" data-user="' + c.authorId + '">경고 결재</button>';
      }
    }
    html += "</div>";
    return html;
  }

  function bindCommentActions(postId, user) {
    app.querySelectorAll(".comment-actions button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var action = btn.dataset.action;
        var commentId = btn.dataset.id;
        var reason = "";

        if (action.indexOf("mod-") === 0 || action.indexOf("req-") === 0) {
          reason = prompt("사유를 입력해 주세요:") || "";
          if (!reason.trim()) { showToast("사유를 입력해야 합니다.", true); return; }
        }

        if (action === "edit") {
          var newContent = prompt("댓글 수정:", btn.closest(".comment-item").querySelector(".comment-text").textContent);
          if (newContent === null) return;
          var res = DB.updateComment(commentId, user.id, newContent);
          if (res.error) showToast(res.error, true);
          else renderPost(postId);
          return;
        }
        if (action === "delete-own") {
          if (!confirm("댓글을 삭제하시겠습니까?")) return;
          DB.moderateComment(user.id, "delete", commentId);
          renderPost(postId);
          return;
        }
        if (action === "hide") {
          DB.blockCommentForUser(user.id, commentId);
          showToast("댓글이 차단(숨김) 처리되었습니다.");
          renderPost(postId);
          return;
        }
        if (action === "mod-delete" || action === "req-delete") {
          var r1 = DB.moderateComment(user.id, "delete", commentId, reason);
          showToast(r1.error || (action === "req-delete" ? "결재 요청이 전송되었습니다." : "댓글이 삭제되었습니다."), !!r1.error);
          renderPost(postId);
          return;
        }
        if (action === "mod-block" || action === "req-block") {
          var r2 = DB.moderateComment(user.id, "block_user", commentId, reason);
          showToast(r2.error || (action === "req-block" ? "차단 결재 요청이 전송되었습니다." : "사용자가 차단되었습니다."), !!r2.error);
          return;
        }
        if (action === "mod-warn" || action === "req-warn") {
          var r3 = DB.moderateComment(user.id, "warn_user", commentId, reason);
          showToast(r3.error || (action === "req-warn" ? "경고 결재 요청이 전송되었습니다." : "경고가 부여되었습니다."), !!r3.error);
          return;
        }
      });
    });
  }

  function renderPost(id) {
    var user = DB.getCurrentUser();
    var post = DB.getPostById(id, user ? user.id : null);

    if (!post) {
      app.innerHTML = '<div class="card empty-state"><p>게시글을 찾을 수 없습니다.</p>' +
        '<a href="#/" class="btn btn-secondary btn-sm" style="margin-top:16px">목록으로</a></div>';
      return;
    }

    var liked = user && post.likes.indexOf(user.id) !== -1;

    app.innerHTML =
      '<div style="max-width:640px;margin:0 auto">' +
        '<a href="#/" class="back-link">← 목록으로</a>' +
        '<article class="card post-detail">' +
          '<div class="post-card-top">' + U.badgeHtml(post.category) +
            '<span class="post-date">' + U.formatDate(post.createdAt) + "</span></div>" +
          "<h1>" + U.escapeHtml(post.title) + "</h1>" +
          '<div class="author" style="margin-bottom:24px">' + U.avatarHtml(post.author, "md") +
            '<span class="author-name">' + U.escapeHtml(post.author.nickname) + U.roleBadgeHtml(post.author) + "</span></div>" +
          '<div class="post-content">' + U.escapeHtml(post.content) + "</div>" +
          U.postImagesHtml(post.images, "full") +
          '<div style="display:flex;align-items:center;gap:16px;padding-top:16px;border-top:1px solid var(--surface-100)">' +
            '<button class="like-btn ' + (liked ? "liked" : "") + '" id="likeBtn" ' + (!user ? "disabled" : "") + ">" +
              '♥ <span id="likeCount">' + post.likes.length + "</span></button>" +
            '<span style="font-size:14px;color:var(--stone-400)">💬 ' + post.comments.length + "개의 댓글</span></div></article>" +
        '<section class="card comments-section"><h2>댓글</h2>' +
          (post.comments.length === 0
            ? '<p class="empty-state" style="padding:16px">아직 댓글이 없습니다.</p>'
            : '<ul class="comment-list">' + post.comments.map(function (c) {
                return '<li class="comment-item" data-id="' + c.id + '">' +
                  U.avatarHtml(c.author, "md") +
                  '<div class="comment-body">' +
                    '<div class="comment-header"><span class="name">' + U.escapeHtml(c.author.nickname) +
                      U.roleBadgeHtml(c.author) + '</span><span class="date">' + U.formatDate(c.createdAt) +
                      (c.updatedAt !== c.createdAt ? " (수정됨)" : "") + "</span></div>" +
                    '<p class="comment-text">' + (c.isDeleted ? "[삭제된 댓글]" : U.escapeHtml(c.content)) + "</p>" +
                    renderCommentActions(c, user, id) +
                  "</div></li>";
              }).join("") + "</ul>") +
          (user
            ? '<form class="comment-form" id="commentForm"><input type="text" class="input" id="commentInput" placeholder="댓글을 남겨보세요..." required>' +
              '<button type="submit" class="btn btn-primary btn-sm">등록</button></form>'
            : '<p style="text-align:center;font-size:14px;color:var(--stone-400);margin-top:16px">댓글 작성은 <a href="#/login" style="color:var(--brand-500)">로그인</a> 후 가능합니다.</p>') +
        "</section></div>";

    var likeBtn = document.getElementById("likeBtn");
    if (likeBtn && user) {
      likeBtn.addEventListener("click", function () {
        var result = DB.toggleLike(id, user.id);
        if (result) {
          document.getElementById("likeCount").textContent = result.likes;
          likeBtn.classList.toggle("liked", result.liked);
        }
      });
    }

    var commentForm = document.getElementById("commentForm");
    if (commentForm) {
      commentForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var content = document.getElementById("commentInput").value.trim();
        if (!content) return;
        DB.createComment(id, user.id, content);
        renderPost(id);
      });
    }

    bindCommentActions(id, user);
  }

  function renderLogin() {
    app.innerHTML =
      '<div class="auth-box"><div class="card"><h1>로그인</h1>' +
        '<p class="subtitle">PeaceInside(피스인사이드)에 오신 것을 환영합니다!</p>' +
        '<div id="authError"></div>' +
        '<form id="loginForm">' +
          '<div class="form-group"><label class="label">아이디</label><input class="input" id="username" required></div>' +
          '<div class="form-group"><label class="label">비밀번호</label><input class="input" id="password" type="password" required></div>' +
          '<button type="submit" class="btn btn-primary btn-full">로그인</button></form>' +
        '<p class="auth-footer">계정이 없으신가요? <a href="#/register">가입하기</a></p></div></div>';

    document.getElementById("loginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      DB.loginUser(document.getElementById("username").value, document.getElementById("password").value)
        .then(function (result) {
          if (result.error) {
            document.getElementById("authError").innerHTML = '<div class="error-msg">' + result.error + "</div>";
            return;
          }
          navigate("#/");
          render();
        });
    });
  }

  function renderRegister() {
    app.innerHTML =
      '<div class="auth-box"><div class="card"><h1>회원가입</h1>' +
        '<p class="subtitle">PeaceInside 커뮤니티에 가입하세요.</p><div id="authError"></div>' +
        '<form id="registerForm">' +
          '<div class="form-group"><label class="label">아이디</label><input class="input" id="username" placeholder="3~30자" required></div>' +
          '<div class="form-group"><label class="label">닉네임</label><input class="input" id="nickname" placeholder="2~12자" required></div>' +
          '<div class="form-group"><label class="label">비밀번호</label><input class="input" id="password" type="password" required></div>' +
          '<button type="submit" class="btn btn-primary btn-full">가입하기</button></form>' +
        '<p class="auth-footer">이미 계정이 있으신가요? <a href="#/login">로그인</a></p></div></div>';

    document.getElementById("registerForm").addEventListener("submit", function (e) {
      e.preventDefault();
      DB.registerUser(
        document.getElementById("username").value,
        document.getElementById("nickname").value,
        document.getElementById("password").value
      ).then(function (result) {
        if (result.error) {
          document.getElementById("authError").innerHTML = '<div class="error-msg">' + result.error + "</div>";
          return;
        }
        navigate("#/");
        render();
      });
    });
  }

  function renderWrite() {
    var user = DB.getCurrentUser();
    if (!user) { navigate("#/login"); render(); return; }

    var pendingImages = [];

    app.innerHTML =
      '<div class="write-box"><div class="card"><h1>새 글 작성</h1><div id="writeError"></div>' +
        '<form id="writeForm"><div class="form-group"><label class="label">카테고리</label>' +
        '<div class="filters" style="justify-content:flex-start;margin-bottom:0" id="catSelect">' +
        DB.CATEGORIES.map(function (cat, i) {
          return '<button type="button" class="chip ' + (i === 0 ? "active" : "") + '" data-cat="' + cat + '">' + cat + "</button>";
        }).join("") + "</div></div>" +
        '<div class="form-group"><label class="label">제목</label><input class="input" id="title" maxlength="100" required></div>' +
        '<div class="form-group"><label class="label">내용</label><textarea class="input" id="content" required></textarea></div>' +
        '<div class="form-group"><label class="label">이미지 <span class="label-hint">(최대 ' + U.MAX_IMAGES + '장, JPG·PNG·GIF·WEBP)</span></label>' +
          '<label class="image-upload-zone" id="imageDropZone">' +
            '<input type="file" id="imageInput" accept="image/jpeg,image/png,image/gif,image/webp" multiple hidden>' +
            '<span class="upload-icon">📷</span>' +
            '<span>클릭하거나 이미지를 드래그하세요</span>' +
          '</label>' +
          '<div class="image-preview-list" id="imagePreviewList"></div></div>' +
        '<div class="form-actions"><button type="submit" class="btn btn-primary" id="submitBtn">게시하기</button>' +
        '<button type="button" class="btn btn-secondary" id="cancelBtn">취소</button></div></form></div></div>';

    function renderPreviews() {
      var list = document.getElementById("imagePreviewList");
      if (!list) return;
      list.innerHTML = pendingImages.map(function (img, idx) {
        return '<div class="image-preview-item">' +
          '<img src="' + img.dataUrl + '" alt="">' +
          '<button type="button" class="image-remove-btn" data-idx="' + idx + '" title="삭제">×</button></div>';
      }).join("");
      list.querySelectorAll(".image-remove-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          pendingImages.splice(parseInt(btn.dataset.idx, 10), 1);
          renderPreviews();
        });
      });
    }

    function addImages(files) {
      if (!files || !files.length) return;
      var remain = U.MAX_IMAGES - pendingImages.length;
      if (remain <= 0) {
        showToast("이미지는 최대 " + U.MAX_IMAGES + "장까지 추가할 수 있습니다.", true);
        return;
      }
      var slice = Array.prototype.slice.call(files, 0, remain);
      U.processImageFiles(slice).then(function (processed) {
        pendingImages = pendingImages.concat(processed);
        renderPreviews();
      }).catch(function (err) {
        showToast(err.message, true);
      });
    }

    var imageInput = document.getElementById("imageInput");
    var dropZone = document.getElementById("imageDropZone");
    imageInput.addEventListener("change", function () {
      addImages(imageInput.files);
      imageInput.value = "";
    });
    dropZone.addEventListener("dragover", function (e) {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", function () {
      dropZone.classList.remove("dragover");
    });
    dropZone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      addImages(e.dataTransfer.files);
    });

    var selectedCat = DB.CATEGORIES[0];
    app.querySelectorAll("#catSelect .chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectedCat = btn.dataset.cat;
        app.querySelectorAll("#catSelect .chip").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
      });
    });
    document.getElementById("cancelBtn").addEventListener("click", function () { navigate("#/"); });
    document.getElementById("writeForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("title").value;
      var content = document.getElementById("content").value;
      if (!title.trim() || !content.trim()) {
        document.getElementById("writeError").innerHTML = '<div class="error-msg">제목과 내용을 입력해 주세요.</div>';
        return;
      }
      var submitBtn = document.getElementById("submitBtn");
      submitBtn.disabled = true;
      submitBtn.textContent = "게시 중...";
      var post = DB.createPost(user.id, title, content, selectedCat, pendingImages.slice());
      if (!post) {
        document.getElementById("writeError").innerHTML = '<div class="error-msg">저장 공간이 부족합니다. 이미지 수를 줄여 주세요.</div>';
        submitBtn.disabled = false;
        submitBtn.textContent = "게시하기";
        return;
      }
      navigate("#/post/" + post.id);
      render();
    });
  }

  function renderMailbox() {
    var user = DB.getCurrentUser();
    if (!user) { navigate("#/login"); render(); return; }

    var mails = DB.getMailbox(user.id);

    app.innerHTML =
      '<div class="mailbox-box"><h1>우편함</h1>' +
        (DB.isAdminPlus(user) ? '<a href="#/notice" class="btn btn-primary btn-sm" style="margin-bottom:16px">공지 작성</a>' : "") +
        (mails.length === 0
          ? '<div class="card empty-state"><p>받은 메일이 없습니다.</p></div>'
          : '<div class="mail-list">' + mails.map(function (m) {
              return '<a href="#/mailbox/' + m.id + '" class="card mail-item ' + (m.read ? "" : "unread") + '">' +
                '<div class="mail-item-top"><span class="mail-type type-' + m.type + '">' + U.mailTypeLabel(m.type) + "</span>" +
                '<span class="post-date">' + U.formatDate(m.createdAt) + "</span></div>" +
                "<h3>" + U.escapeHtml(m.subject) + "</h3>" +
                '<p class="mail-from">보낸 사람: ' + U.escapeHtml(m.sender.nickname) + "</p></a>";
            }).join("") + "</div>") +
      "</div>";
  }

  function renderMailRead(id) {
    var user = DB.getCurrentUser();
    if (!user) { navigate("#/login"); render(); return; }

    var mail = DB.getMessageById(id, user.id);
    if (!mail) {
      app.innerHTML = '<div class="card empty-state"><p>메일을 찾을 수 없습니다.</p>' +
        '<a href="#/mailbox" class="btn btn-secondary btn-sm" style="margin-top:12px">우편함으로</a></div>';
      return;
    }

    DB.markMessageRead(id, user.id);

    var approvalActions = "";
    if (mail.type === "approval_request" && mail.meta && mail.meta.approvalId && DB.isAdminPlus(user)) {
      approvalActions =
        '<div class="approval-actions">' +
          '<button class="btn btn-primary btn-sm" id="approveBtn">승인</button>' +
          '<button class="btn btn-secondary btn-sm" id="rejectBtn">거절</button></div>';
    }

    app.innerHTML =
      '<div class="mailbox-box"><a href="#/mailbox" class="back-link">← 우편함</a>' +
        '<div class="card mail-read">' +
          '<div class="mail-item-top"><span class="mail-type type-' + mail.type + '">' + U.mailTypeLabel(mail.type) + "</span>" +
          '<span class="post-date">' + U.formatDate(mail.createdAt) + "</span></div>" +
          "<h1>" + U.escapeHtml(mail.subject) + "</h1>" +
          '<p class="mail-from">보낸 사람: ' + U.escapeHtml(mail.sender.nickname) + "</p>" +
          '<div class="mail-body">' + U.escapeHtml(mail.body).replace(/\n/g, "<br>") + "</div>" +
          approvalActions + "</div></div>";

    if (mail.meta && mail.meta.approvalId) {
      var approveBtn = document.getElementById("approveBtn");
      var rejectBtn = document.getElementById("rejectBtn");
      if (approveBtn) approveBtn.addEventListener("click", function () {
        var r = DB.reviewApproval(mail.meta.approvalId, user.id, true);
        showToast(r.error || "승인되었습니다.", !!r.error);
        render();
      });
      if (rejectBtn) rejectBtn.addEventListener("click", function () {
        var r = DB.reviewApproval(mail.meta.approvalId, user.id, false);
        showToast(r.error || "거절되었습니다.", !!r.error);
        render();
      });
    }
  }

  function renderNoticeWrite() {
    var user = DB.getCurrentUser();
    if (!user || !DB.isAdminPlus(user)) { navigate("#/"); render(); return; }

    app.innerHTML =
      '<div class="write-box"><div class="card"><h1>공지 작성</h1>' +
        '<p class="subtitle">공지는 모든 회원의 우편함으로 발송됩니다.</p><div id="noticeError"></div>' +
        '<form id="noticeForm">' +
          '<div class="form-group"><label class="label">제목</label><input class="input" id="subject" required></div>' +
          '<div class="form-group"><label class="label">내용</label><textarea class="input" id="body" required></textarea></div>' +
          '<div class="form-actions"><button type="submit" class="btn btn-primary">공지 발송</button>' +
          '<button type="button" class="btn btn-secondary" id="cancelBtn">취소</button></div></form></div></div>';

    document.getElementById("cancelBtn").addEventListener("click", function () { navigate("#/mailbox"); });
    document.getElementById("noticeForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var r = DB.sendNotice(user.id, document.getElementById("subject").value, document.getElementById("body").value);
      if (r.error) {
        document.getElementById("noticeError").innerHTML = '<div class="error-msg">' + r.error + "</div>";
        return;
      }
      showToast("공지가 모든 회원 우편함으로 발송되었습니다.");
      navigate("#/mailbox");
      render();
    });
  }

  function renderApprovals() {
    var user = DB.getCurrentUser();
    if (!user || !DB.isAdminPlus(user)) { navigate("#/"); render(); return; }

    var pending = DB.getPendingApprovals();
    var typeLabel = { delete_comment: "댓글 삭제", block_user: "사용자 차단", warn_user: "사용자 경고" };

    app.innerHTML =
      '<div class="mailbox-box"><h1>결재 대기함</h1>' +
        (pending.length === 0
          ? '<div class="card empty-state"><p>대기 중인 결재 요청이 없습니다.</p></div>'
          : pending.map(function (req) {
              return '<div class="card approval-item" data-id="' + req.id + '">' +
                '<div class="mail-item-top"><span class="mail-type type-approval_request">' + (typeLabel[req.type] || req.type) + "</span>" +
                '<span class="post-date">' + U.formatDate(req.createdAt) + "</span></div>" +
                "<p><strong>요청자:</strong> " + U.escapeHtml(req.requester.nickname) + " (수습 관리자)</p>" +
                (req.target ? "<p><strong>대상:</strong> " + U.escapeHtml(req.target.nickname) + "</p>" : "") +
                "<p><strong>사유:</strong> " + U.escapeHtml(req.reason) + "</p>" +
                '<div class="approval-actions">' +
                  '<button class="btn btn-primary btn-sm approve-btn" data-id="' + req.id + '">승인</button>' +
                  '<button class="btn btn-secondary btn-sm reject-btn" data-id="' + req.id + '">거절</button></div></div>';
            }).join(""));

    app.querySelectorAll(".approve-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        DB.reviewApproval(btn.dataset.id, user.id, true);
        showToast("승인되었습니다.");
        renderApprovals();
        renderNav();
      });
    });
    app.querySelectorAll(".reject-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        DB.reviewApproval(btn.dataset.id, user.id, false);
        showToast("거절되었습니다.");
        renderApprovals();
        renderNav();
      });
    });
  }

  function renderProfile() {
    var user = DB.getCurrentUser();
    if (!user) { navigate("#/login"); render(); return; }

    var stats = DB.getUserStats(user.id);
    var posts = DB.getUserPosts(user.id);

    app.innerHTML =
      '<div class="profile-box"><div class="card"><div class="profile-header">' +
        U.avatarHtml(user, "lg") +
        '<div class="profile-info" id="profileView">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start"><div>' +
            "<h1>" + U.escapeHtml(user.nickname) + U.roleBadgeHtml(user) + "</h1>" +
            '<p class="username">@' + U.escapeHtml(user.username) + "</p>" +
            (user.bio ? '<p class="bio">' + U.escapeHtml(user.bio) + "</p>" : "") +
            (user.warnings > 0 ? '<p class="warn-count">⚠ 누적 경고 ' + user.warnings + "회</p>" : "") +
          '</div><button class="btn btn-secondary btn-sm" id="editBtn">프로필 수정</button></div></div>' +
        '<div class="profile-info" id="profileEdit" style="display:none">' +
          '<input class="input" id="editNickname" value="' + U.escapeHtml(user.nickname) + '" maxlength="12">' +
          '<textarea class="input" id="editBio" maxlength="100" style="min-height:80px;margin-top:8px">' + U.escapeHtml(user.bio) + "</textarea>" +
          '<div id="profileError"></div>' +
          '<div style="display:flex;gap:8px;margin-top:8px">' +
            '<button class="btn btn-primary btn-sm" id="saveBtn">저장</button>' +
            '<button class="btn btn-secondary btn-sm" id="cancelEditBtn">취소</button></div></div></div>' +
        '<div class="stats">' +
          "<div><p class=\"stat-num\">" + stats.postCount + '</p><p class="stat-label">게시글</p></div>' +
          "<div><p class=\"stat-num\">" + stats.commentCount + '</p><p class="stat-label">댓글</p></div>' +
          "<div><p class=\"stat-num\">" + stats.likeCount + '</p><p class="stat-label">받은 좋아요</p></div></div></div>' +
        '<div class="profile-posts"><h2>내가 작성한 글</h2>' +
        (posts.length === 0 ? '<div class="card empty-state"><p>아직 작성한 글이 없습니다.</p></div>'
          : posts.map(function (post) {
              return '<a href="#/post/' + post.id + '" class="card profile-post-item"><div class="row"><h3>' +
                U.escapeHtml(post.title) + '</h3><span class="post-date">' + U.formatDate(post.createdAt) + "</span></div>" +
                "<p>" + U.escapeHtml(post.content) + "</p></a>";
            }).join("")) + "</div>" +
        '<div class="card" style="margin-top:24px"><h2 style="font-size:16px;font-weight:700;margin-bottom:12px">데이터 관리</h2>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button class="btn btn-secondary btn-sm" id="exportBtn">내보내기</button>' +
            '<label class="btn btn-secondary btn-sm" style="cursor:pointer">가져오기<input type="file" accept=".json" id="importInput" hidden></label></div>' +
          '<p id="importMsg" style="font-size:13px;margin-top:8px"></p></div></div>';

    document.getElementById("editBtn").addEventListener("click", function () {
      document.getElementById("profileView").style.display = "none";
      document.getElementById("profileEdit").style.display = "block";
    });
    document.getElementById("cancelEditBtn").addEventListener("click", function () {
      document.getElementById("profileView").style.display = "block";
      document.getElementById("profileEdit").style.display = "none";
    });
    document.getElementById("saveBtn").addEventListener("click", function () {
      var updated = DB.updateProfile(user.id, document.getElementById("editNickname").value, document.getElementById("editBio").value);
      if (!updated) document.getElementById("profileError").innerHTML = '<div class="error-msg">닉네임은 2~12자여야 합니다.</div>';
      else render();
    });
    document.getElementById("exportBtn").addEventListener("click", DB.exportData);
    document.getElementById("importInput").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      DB.importData(file).then(function () {
        document.getElementById("importMsg").textContent = "가져오기 완료!";
        setTimeout(render, 800);
      }).catch(function (err) {
        document.getElementById("importMsg").textContent = err.message;
      });
    });
  }

  function render() {
    try {
      if (!DB || !U) {
        throw new Error("스크립트 로드 실패: js/db.js 또는 js/utils.js를 확인해 주세요.");
      }
      renderNav();
      var route = parseRoute();
      switch (route.view) {
        case "login": renderLogin(); break;
        case "register": renderRegister(); break;
        case "write": renderWrite(); break;
        case "profile": renderProfile(); break;
        case "mailbox": renderMailbox(); break;
        case "mail-read": renderMailRead(route.id); break;
        case "notice-write": renderNoticeWrite(); break;
        case "approvals": renderApprovals(); break;
        case "post": renderPost(route.id); break;
        default: renderHome();
      }
    } catch (err) {
      var msg = err && err.message ? err.message : String(err);
      app.innerHTML =
        '<div class="card empty-state" style="max-width:520px;margin:40px auto">' +
          "<p>페이지를 불러오지 못했습니다.</p>" +
          '<p style="font-size:13px;color:#78716c;margin-top:8px">' + msg + "</p>" +
          '<p style="font-size:13px;color:#78716c;margin-top:12px">index.html과 js 폴더가 같은 위치에 있는지 확인해 주세요.</p></div>';
      if (nav) nav.innerHTML = "";
      console.error(err);
    }
  }

  function boot() {
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  window.addEventListener("hashchange", render);
})();
