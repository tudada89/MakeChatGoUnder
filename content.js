// content.js
let moveChatInterval;

// 用來獲取聊天室網址 (僅在 iframe 空白時使用)
function getChatUrl(oldsrc) {
    // 有成功紀錄原src
    if (oldsrc) {
        return oldsrc;
    }

    // 未成功紀錄原src (使用類似彈出式聊天室的url，會導致聊天室沒有關閉的按鈕)
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');
    if (videoId) {
        return `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${window.location.hostname}`;
    }
    return null;
}

// 【新增】隱藏並重置聊天室樣式 (給一般影片使用)
function hideChatContainer(container) {
    if (container) {
        // 移除我們加的樣式 class，讓它變回普通 div 或隱藏
        container.classList.remove("moved-chat-container");
        // 強制隱藏
        container.style.display = "none";
    }
}

// 【新增】顯示聊天室樣式 (給直播使用)
function showChatContainer(container) {
    if (container) {
        container.classList.add("moved-chat-container");
        // container.style.display = "block"; // 透過CSS控制
    }
}

function moveChatToBottom() {
    // 1. 核心判斷：聊天室本體 (#chat) 是否存在且可見？
    // YouTube 的聊天室本體通常是 <ytd-live-chat-frame id="chat">
    const chatFrame = document.querySelector("#chat");

    // 找到我們要搬運的容器 (通常是 chatFrame 的外層 #chat-container，如果沒有就搬 chatFrame 本身)
    const chatContainer = document.querySelector("#chat-container") || chatFrame;

    // 如果連容器都找不到，直接退出
    if (!chatContainer) return;

    // 【關鍵修正】檢查這是不是一部「沒有聊天室」的影片
    // 條件：找不到 chatFrame，或是 chatFrame 被隱藏 (hidden)，或是高度為 0
    const isChatHidden = !chatFrame ||
        chatFrame.hasAttribute("hidden") ||
        window.getComputedStyle(chatFrame).display === "none";

    // 2. 如果判定為「無聊天室」，執行隱藏邏輯並退出
    if (isChatHidden) {
        // console.log("MakeChatGoUnder: 此影片無聊天室，隱藏區塊");
        hideChatContainer(chatContainer);
        return;
    }

    // --- 以下為確認有聊天室的邏輯 ---

    const primaryInner = document.querySelector("#primary-inner");
    const below = document.querySelector("#below");

    if (primaryInner && below) {
        // 確保容器是顯示狀態
        showChatContainer(chatContainer);

        // 檢查位置是否正確 (是否已經在 below 之前)
        if (chatContainer.nextElementSibling !== below) {
            console.log("MakeChatGoUnder: 偵測到直播，正在搬移聊天室...");

            // 搬移前先保留src避免搬移後iframe的src消失
            const src = chatContainer.querySelector("iframe").contentWindow.location.href;

            // 搬移
            primaryInner.insertBefore(chatContainer, below);

            // 檢查 iframe 是否空白 (修正重載問題)
            setTimeout(() => {
                const iframe = chatContainer.querySelector("iframe");
                if (iframe) {
                    // 如果 iframe 沒有 src 或 src 是空的
                    if (!iframe.src || iframe.src === "about:blank") {
                        const chatUrl = getChatUrl(src);
                        if (chatUrl) {
                            console.log("MakeChatGoUnder: 修復聊天室 URL");
                            iframe.src = chatUrl;
                        }
                    }
                }
            }, 500);
        }
    }
}

function startObserver() {
    if (moveChatInterval) clearInterval(moveChatInterval);

    // 1. 定時檢查
    moveChatInterval = setInterval(() => {
        // 只有在 /watch 頁面才工作
        if (window.location.href.includes("/watch")) {
            moveChatToBottom();
        }
    }, 1000);

    // 2. 監聽劇院模式/全螢幕切換 (屬性變化)
    const appElement = document.querySelector("ytd-watch-flexy");
    if (appElement) {
        new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type === "attributes" && (mutation.attributeName === "theater" || mutation.attributeName === "fullscreen")) {
                    // console.log("MakeChatGoUnder: 模式切換，重新檢查");
                    setTimeout(moveChatToBottom, 100);
                }
            }
        }).observe(appElement, { attributes: true });
    }
}

// 啟動
startObserver();

// 監聽網址變化 (SPA 切換影片時)
let lastUrl = location.href;
new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
        lastUrl = url;
        // 切換影片後，先稍微等一下再啟動檢查，讓 YT DOM 載入
        setTimeout(startObserver, 1000);
    }
}).observe(document, { subtree: true, childList: true });