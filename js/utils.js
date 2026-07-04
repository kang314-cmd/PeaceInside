const PeaceInsideUtils = (function () {
  const BADGE_CLASS = {
    "자유": "badge-자유",
    "일상": "badge-일상",
    "Q&A": "badge-qna",
    "정보공유": "badge-정보공유",
    "모임": "badge-모임",
  };

  const ROLE_CLASS = {
    chief_manager: "role-chief-manager",
    manager: "role-manager",
    chief_admin: "role-chief-admin",
    admin: "role-admin",
    trainee_admin: "role-trainee",
  };

  function formatDate(iso) {
    var date = new Date(iso);
    var now = new Date();
    var diff = now - date;
    var minutes = Math.floor(diff / 60000);
    var hours = Math.floor(diff / 3600000);
    var days = Math.floor(diff / 86400000);

    if (minutes < 1) return "방금 전";
    if (minutes < 60) return minutes + "분 전";
    if (hours < 24) return hours + "시간 전";
    if (days < 7) return days + "일 전";

    return date.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  function getInitial(nickname) {
    return nickname.charAt(0).toUpperCase();
  }

  function escapeHtml(str) {
    if (str === undefined || str === null) return "";
    var div = document.createElement("div");
    div.textContent = String(str);
    return div.innerHTML;
  }

  function avatarHtml(user, size) {
    size = size || "sm";
    var cls = size === "lg" ? "avatar avatar-lg" : size === "md" ? "avatar avatar-md" : "avatar avatar-sm";
    return '<div class="' + cls + '" style="background:' + user.avatarColor + '">' + getInitial(user.nickname) + "</div>";
  }

  function badgeHtml(category) {
    var cls = BADGE_CLASS[category] || "badge-자유";
    return '<span class="badge ' + cls + '">' + escapeHtml(category) + "</span>";
  }

  function roleBadgeHtml(user) {
    if (!user || !user.role || user.role === "member") return "";
    var cls = ROLE_CLASS[user.role] || "";
    return '<span class="role-badge ' + cls + '">' + escapeHtml(user.roleLabel || "") + "</span>";
  }

  function mailTypeLabel(type) {
    var labels = {
      direct: "쪽지",
      notice: "공지",
      system: "시스템",
      approval_request: "결재 요청",
      approval_result: "결재 결과",
    };
    return labels[type] || "메일";
  }

  var MAX_IMAGES = 5;
  var MAX_IMAGE_MB = 2;

  function processImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file.type.match(/^image\/(jpeg|png|gif|webp)$/)) {
        reject(new Error("JPG, PNG, GIF, WEBP 이미지만 업로드할 수 있습니다."));
        return;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        reject(new Error("이미지는 " + MAX_IMAGE_MB + "MB 이하여야 합니다."));
        return;
      }
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = new Image();
        img.onload = function () {
          var maxW = 1200;
          var w = img.width;
          var h = img.height;
          if (w > maxW) {
            h = Math.round(h * (maxW / w));
            w = maxW;
          }
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve({
            name: file.name,
            dataUrl: canvas.toDataURL("image/jpeg", 0.85),
          });
        };
        img.onerror = function () { reject(new Error("이미지를 불러올 수 없습니다.")); };
        img.src = e.target.result;
      };
      reader.onerror = function () { reject(new Error("파일 읽기 실패")); };
      reader.readAsDataURL(file);
    });
  }

  function processImageFiles(files) {
    var list = Array.prototype.slice.call(files, 0, MAX_IMAGES);
    return Promise.all(list.map(processImageFile));
  }

  function postImagesHtml(images, mode) {
    if (!images || !images.length) return "";
    mode = mode || "full";
    if (mode === "thumb") {
      return '<div class="post-thumb"><img src="' + images[0].dataUrl + '" alt=""></div>';
    }
    return '<div class="post-images">' + images.map(function (img, i) {
      return '<figure class="post-image-item"><img src="' + img.dataUrl + '" alt="' + escapeHtml(img.name || "image") + '"></figure>';
    }).join("") + "</div>";
  }

  return {
    formatDate: formatDate,
    escapeHtml: escapeHtml,
    avatarHtml: avatarHtml,
    badgeHtml: badgeHtml,
    roleBadgeHtml: roleBadgeHtml,
    mailTypeLabel: mailTypeLabel,
    MAX_IMAGES: MAX_IMAGES,
    processImageFile: processImageFile,
    processImageFiles: processImageFiles,
    postImagesHtml: postImagesHtml,
  };
})();

var FriendSpaceUtils = PeaceInsideUtils;
