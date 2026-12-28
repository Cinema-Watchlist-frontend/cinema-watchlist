window.MovieDiscussion = {
  mount({ movieId, movie, user, request, onAuth, notify, t, language }) {
    const root = document.getElementById("movieDiscussion");
    if (!root) return;

    const expandedThreads = new Set();
    const revealedSpoilers = new Set();
    let replyingTo = null;
    let editingId = null;
    let comments = [];
    let sortOrder = "newest";
    let loading = true;
    let loadError = false;

    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
    const tr = key => t(key);
    const initials = name => String(name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
    const avatar = person => person?.userAvatar
      ? `<img class="discussion-avatar" src="${escapeHtml(person.userAvatar)}" alt="">`
      : `<span class="discussion-avatar discussion-avatar-initials" aria-hidden="true">${escapeHtml(initials(person?.userName))}</span>`;
    const isOwner = item => Boolean(user && String(item.userId) === String(user.id));
    const isAdmin = user?.role === "admin";
    const formatTime = timestamp => {
      const age = Math.max(0, Date.now() - new Date(timestamp).getTime());
      const units = [
        ["minute", 60 * 1000], ["hour", 60 * 60 * 1000], ["day", 24 * 60 * 60 * 1000],
        ["week", 7 * 24 * 60 * 60 * 1000], ["month", 30 * 24 * 60 * 60 * 1000], ["year", 365 * 24 * 60 * 60 * 1000]
      ];
      if (age < 60 * 1000) return tr("justNow");
      const [unit, size] = units.reduce((chosen, candidate) => age >= candidate[1] ? candidate : chosen, units[0]);
      return new Intl.RelativeTimeFormat(language === "km" ? "km" : language === "zh" ? "zh-CN" : "en", { numeric: "auto" })
        .format(-Math.floor(age / size), unit);
    };
    const orderedComments = () => [...comments].sort((a, b) => {
      if (sortOrder === "liked") return (b.likes?.length || 0) - (a.likes?.length || 0) || new Date(b.createdAt) - new Date(a.createdAt);
      return sortOrder === "oldest"
        ? new Date(a.createdAt) - new Date(b.createdAt)
        : new Date(b.createdAt) - new Date(a.createdAt);
    });

    function renderItem(item, isReply = false) {
      const liked = Boolean(user && (item.likes || []).some(id => String(id) === String(user.id)));
      const editing = editingId === item.id;
      const spoilerShown = revealedSpoilers.has(item.id);
      const canEdit = isOwner(item);
      const canDelete = canEdit || isAdmin;
      const actionButtons = `
        <button type="button" class="discussion-action ${liked ? "is-liked" : ""}" data-action="like" data-id="${escapeHtml(item.id)}" aria-pressed="${liked}">
          <span aria-hidden="true">${liked ? "♥" : "♡"}</span> ${tr(liked ? "liked" : "like")} <span class="discussion-like-count">${item.likes?.length || 0}</span>
        </button>
        ${!isReply ? `<button type="button" class="discussion-action" data-action="reply" data-id="${escapeHtml(item.id)}">${tr("reply")}</button>` : ""}
        ${canEdit ? `<button type="button" class="discussion-action" data-action="edit" data-id="${escapeHtml(item.id)}">${tr("edit")}</button>` : ""}
        ${canDelete ? `<button type="button" class="discussion-action discussion-delete-action" data-action="delete" data-id="${escapeHtml(item.id)}">${tr("delete")}</button>` : ""}`;
      const content = editing
        ? `<form class="discussion-edit-form" data-form="edit" data-id="${escapeHtml(item.id)}">
            <textarea class="discussion-textarea" name="text" maxlength="2000" required>${escapeHtml(item.text)}</textarea>
            <label class="discussion-spoiler-toggle"><input type="checkbox" name="isSpoiler" ${item.isSpoiler ? "checked" : ""}> ${tr("markSpoiler")}</label>
            <div class="discussion-form-actions"><button class="button primary" type="submit">${tr("save")}</button><button class="button ghost" type="button" data-action="cancel-edit">${tr("cancel")}</button></div>
          </form>`
        : `<div class="discussion-message">
            ${item.isSpoiler ? `<span class="discussion-spoiler-label">${tr("spoiler")}</span>` : ""}
            ${item.isSpoiler && !spoilerShown
              ? `<button type="button" class="discussion-spoiler-reveal" data-action="spoiler" data-id="${escapeHtml(item.id)}">${tr("showSpoiler")}</button>`
              : `<p>${escapeHtml(item.text)}</p>${item.isSpoiler ? `<button type="button" class="discussion-spoiler-reveal" data-action="spoiler" data-id="${escapeHtml(item.id)}">${tr("hideSpoiler")}</button>` : ""}`}
          </div>`;
      return `<article class="discussion-item ${isReply ? "discussion-reply" : ""}" data-item-id="${escapeHtml(item.id)}">
        ${avatar(item)}
        <div class="discussion-item-main">
          <div class="discussion-bubble">
            <div class="discussion-author-row"><strong>${escapeHtml(item.userName)}</strong><span>·</span><time datetime="${escapeHtml(item.createdAt)}">${formatTime(item.createdAt)}</time>${item.updatedAt ? `<span class="discussion-edited">${tr("edited")}</span>` : ""}</div>
            ${content}
          </div>
          <div class="discussion-actions">${actionButtons}</div>
          ${!isReply && item.replies?.length ? `<button type="button" class="discussion-thread-toggle" data-action="thread" data-id="${escapeHtml(item.id)}">
            <span aria-hidden="true">${expandedThreads.has(item.id) ? "⌃" : "⌄"}</span>
            ${expandedThreads.has(item.id) ? tr("hideReplies") : `${tr("viewReplies")} (${item.replies.length})`}
          </button>` : ""}
          ${!isReply && replyingTo === item.id ? replyForm(item.id) : ""}
          ${!isReply && expandedThreads.has(item.id) && item.replies?.length ? `<div class="discussion-replies">${item.replies.map(reply => renderItem(reply, true)).join("")}</div>` : ""}
        </div>
      </article>`;
    }

    function replyForm(parentId) {
      return `<form class="discussion-reply-form" data-form="reply" data-id="${escapeHtml(parentId)}">
        <textarea class="discussion-textarea" name="text" maxlength="2000" required placeholder="${escapeHtml(tr("writeReply"))}"></textarea>
        <label class="discussion-spoiler-toggle"><input type="checkbox" name="isSpoiler"> ${tr("markSpoiler")}</label>
        <button class="button primary" type="submit">${tr("reply")}</button>
      </form>`;
    }

    function render() {
      const currentName = user?.name || tr("guest");
      const currentAvatar = avatar({ userName: currentName, userAvatar: user?.avatar || null });
      root.innerHTML = `
        <div class="discussion-heading">
          <div><span class="eyebrow">${tr("movieConversation")}</span><h2>${tr("discussionComments")}</h2></div>
          <label class="discussion-sort"><span>${tr("sortBy")}</span>
            <select id="discussionSort" aria-label="${escapeHtml(tr("sortBy"))}">
              <option value="newest" ${sortOrder === "newest" ? "selected" : ""}>${tr("newestFirst")}</option>
              <option value="liked" ${sortOrder === "liked" ? "selected" : ""}>${tr("mostLiked")}</option>
              <option value="oldest" ${sortOrder === "oldest" ? "selected" : ""}>${tr("oldestFirst")}</option>
            </select>
          </label>
        </div>
        <form class="discussion-composer" id="discussionComposer">
          ${currentAvatar}
          <div class="discussion-composer-main">
            <div class="discussion-composer-title"><strong>${escapeHtml(currentName)}</strong><span>${tr("writeAComment")}</span></div>
            <textarea class="discussion-textarea" name="text" maxlength="2000" required placeholder="${escapeHtml(tr("shareThoughts"))}" ${loading ? "disabled" : ""}></textarea>
            <div class="discussion-composer-footer">
              <label class="discussion-spoiler-toggle"><input type="checkbox" name="isSpoiler"> ${tr("markSpoiler")}</label>
              <button class="button primary discussion-submit" type="submit" ${loading ? "disabled" : ""}>${loading ? tr("loadingComments") : tr("postComment")}</button>
            </div>
            ${!user ? `<p class="discussion-signin-hint">${tr("signInToDiscuss")}</p>` : ""}
          </div>
        </form>
        <div class="discussion-status" role="status" aria-live="polite">${loading ? tr("loadingComments") : loadError ? tr("failedToLoadComments") : ""}</div>
        <div class="discussion-list">${loading ? "" : orderedComments().map(item => renderItem(item)).join("")}</div>
        ${!loading && !loadError && !comments.length ? `<div class="discussion-empty"><span aria-hidden="true">✦</span><h3>${tr("noCommentsYet")}</h3><p>${tr("beFirstToDiscuss")}</p></div>` : ""}`;
      root.querySelector("#discussionSort").addEventListener("change", event => {
        sortOrder = event.target.value;
        render();
      });
      root.querySelector("#discussionComposer").addEventListener("submit", postComment);
      root.querySelector(".discussion-list").addEventListener("click", handleAction);
      root.querySelectorAll(".discussion-reply-form, .discussion-edit-form").forEach(form => form.addEventListener("submit", handleForm));
      root.querySelectorAll('[data-action="cancel-edit"]').forEach(button => button.addEventListener("click", () => {
        editingId = null;
        render();
      }));
      root.querySelectorAll(".discussion-reply-form").forEach(form => form.querySelector("textarea").focus({ preventScroll: true }));
    }

    async function ensureAuth() {
      if (user) return true;
      await onAuth();
      return false;
    }

    async function postComment(event) {
      event.preventDefault();
      const form = event.currentTarget;
      const text = form.elements.text.value.trim();
      if (!text) {
        form.elements.text.focus();
        return;
      }
      if (!(await ensureAuth())) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const created = await request(`/api/movies/${movieId}/discussions`, {
          method: "POST",
          body: JSON.stringify({ text, isSpoiler: form.elements.isSpoiler.checked })
        });
        comments.unshift(created);
        expandedThreads.add(created.id);
        notify(tr("commentPostedSuccessfully"));
        render();
      } catch (error) {
        button.disabled = false;
        notify(error.message || tr("failedToLoadComments"), "error");
      }
    }

    async function handleForm(event) {
      event.preventDefault();
      const form = event.currentTarget;
      const text = form.elements.text.value.trim();
      if (!text) {
        form.elements.text.focus();
        return;
      }
      if (!(await ensureAuth())) return;
      const id = form.dataset.id;
      const isReply = form.dataset.form === "reply";
      try {
        if (isReply) {
          const created = await request(`/api/movies/${movieId}/discussions/${encodeURIComponent(id)}/replies`, {
            method: "POST",
            body: JSON.stringify({ text, isSpoiler: form.elements.isSpoiler.checked })
          });
          const parent = comments.find(item => item.id === id);
          if (!parent) throw new Error(tr("failedToLoadComments"));
          parent.replies.push(created);
          expandedThreads.add(parent.id);
          replyingTo = null;
          notify(tr("replyPostedSuccessfully"));
        } else {
          const updated = await request(`/api/movies/${movieId}/discussions/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: JSON.stringify({ text, isSpoiler: form.elements.isSpoiler.checked })
          });
          updateItem(id, updated);
          editingId = null;
          notify(tr("commentUpdatedSuccessfully"));
        }
        render();
      } catch (error) {
        notify(error.message || tr("failedToLoadComments"), "error");
      }
    }

    function updateItem(id, updated) {
      for (const comment of comments) {
        if (comment.id === id) {
          Object.assign(comment, updated);
          return;
        }
        const reply = comment.replies.find(item => item.id === id);
        if (reply) {
          Object.assign(reply, updated);
          return;
        }
      }
    }

    async function handleAction(event) {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const { action, id } = button.dataset;
      if (action === "thread") {
        expandedThreads.has(id) ? expandedThreads.delete(id) : expandedThreads.add(id);
        render();
        return;
      }
      if (action === "spoiler") {
        revealedSpoilers.has(id) ? revealedSpoilers.delete(id) : revealedSpoilers.add(id);
        render();
        return;
      }
      if (action === "reply") {
        if (!(await ensureAuth())) return;
        replyingTo = replyingTo === id ? null : id;
        expandedThreads.add(id);
        render();
        root.querySelector(".discussion-reply-form textarea")?.focus({ preventScroll: true });
        return;
      }
      if (action === "edit") {
        editingId = id;
        render();
        root.querySelector(".discussion-edit-form textarea")?.focus({ preventScroll: true });
        return;
      }
      if (action === "delete") {
        if (!window.confirm(tr("confirmDelete"))) return;
        try {
          await request(`/api/movies/${movieId}/discussions/${encodeURIComponent(id)}`, { method: "DELETE" });
          comments = comments.filter(item => item.id !== id);
          comments.forEach(item => { item.replies = item.replies.filter(reply => reply.id !== id); });
          notify(tr("commentDeletedSuccessfully"));
          render();
        } catch (error) {
          notify(error.message || tr("failedToLoadComments"), "error");
        }
        return;
      }
      if (action === "like") {
        if (!(await ensureAuth())) return;
        button.disabled = true;
        try {
          const updated = await request(`/api/movies/${movieId}/discussions/${encodeURIComponent(id)}/like`, { method: "POST" });
          updateItem(id, updated);
          render();
        } catch (error) {
          button.disabled = false;
          notify(error.message || tr("failedToLoadComments"), "error");
        }
      }
    }

    async function load() {
      render();
      try {
        comments = await request(`/api/movies/${movieId}/discussions`);
        loading = false;
        loadError = false;
        render();
      } catch (error) {
        loading = false;
        loadError = true;
        render();
        notify(error.message || tr("failedToLoadComments"), "error");
      }
    }

    load();
  }
};
