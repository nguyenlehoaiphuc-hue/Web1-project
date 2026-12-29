let toastTimer = null;

function showToast(type = 'success', message) {
    // Ẩn toast đang hiện (nếu có) để hai loại không chồng lên nhau
    hideToast("success");
    hideToast("warning");

    const id = type === 'success' ? "#toast-success" : "#toast-warning";
    document.querySelector(`${id} .toast-message`).textContent = message;
    document.querySelector(id).classList.remove("hidden");

    toastTimer = setTimeout(() => {
        hideToast(type);
    }, 3000);
}

function hideToast(type = 'success') {
    if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
    }
    const id = type === 'success' ? "#toast-success" : "#toast-warning";
    document.querySelector(id).classList.add("hidden");
}

document.querySelector('#toast-success button').addEventListener('click', () => hideToast("success"));
document.querySelector('#toast-warning button').addEventListener('click', () => hideToast("warning"));
