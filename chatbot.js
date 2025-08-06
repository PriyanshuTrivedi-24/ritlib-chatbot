(function() {
    'use strict';

    const CONFIG = {
        API_BASE_URL: 'http://localhost:8000',
        THEME: 'blue',
        POSITION: 'bottom-right',
        AUTO_SHOW_NOTIFICATION: true,
        NOTIFICATION_DELAY: 5000,
        CONVERSATION_MEMORY: true,
        TYPING_DELAY: 1200,
        MAX_MESSAGE_LENGTH: 500,
        WIDGET_TITLE: "ADA - Library Assistant",
        WELCOME_MESSAGE_DURATION: 4000
    };

    let isOpen = false;
    let isTyping = false;
    let sessionId = 'chat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    let conversationHistory = [];
    let messageCount = 0;
    let hasShownNotification = false;
    let minimizeBtn;

    // DOM Elements
    let chatToggle, chatWindow, chatInput, sendBtn, newChatBtn, chatMessages, typingIndicator, welcomePopup, notification;

    function formatMessage(text) {
        return text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>')
            .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
            .replace(/([\w\.-]+@[\w\.-]+\.\w+)/g, '<a href="mailto:$1">$1</a>')
            .replace(/(\d{3}-\d{4}-\d{4})/g, '<a href="tel:$1">$1</a>');
    }

    function getThemeColors(theme) {
        const themes = {
            blue: {
                primary: '#0066cc',
                secondary: '#4285f4',
                light: '#f0f7ff',
                accent: '#1976d2',
                text: '#1a237e',
                gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                shadow: 'rgba(102, 126, 234, 0.3)'
            }
        };
        return themes[theme] || themes.blue;
    }

    function getPositionStyles(position) {
        const positions = {
            'bottom-right': { bottom: '20px', right: '20px' },
            'bottom-left': { bottom: '20px', left: '20px' },
            'top-right': { top: '20px', right: '20px' },
            'top-left': { top: '20px', left: '20px' }
        };
        return positions[position] || positions['bottom-right'];
    }

    function isMobile() {
        return window.innerWidth <= 768;
    }

    function createStyles() {
        const colors = getThemeColors(CONFIG.THEME);
        const position = getPositionStyles(CONFIG.POSITION);

        const css = `
        /* Reset and base styles */
        #msrit-chatbot * {
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 0;
            padding: 0;
        }

        #msrit-chatbot {
            position: fixed;
            ${Object.entries(position).map(([k, v]) => `${k}: ${v}`).join('; ')};;
            z-index: 2147483647;
            font-size: 14px;
        }

        /* Chat toggle button */
        .chat-toggle {
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: ${colors.primary};
            border: none;
            cursor: pointer;
            color: white;
            font-size: 24px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.3s ease;
        }

        .chat-toggle:hover {
            background: ${colors.secondary};
            transform: scale(1.1);
        }

        .chat-toggle.open {
            background: #ff4444;
        }

        .chat-notification {
            position: absolute;
            top: -6px;
            right: -6px;
            width: 20px;
            height: 20px;
            background: #ff4444;
            border-radius: 50%;
            display: none;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            color: white;
            border: 2px solid white;
        }

        .chat-notification.show {
            display: flex;
        }

        /* Welcome popup */
        .welcome-popup {
            position: fixed;
            bottom: ${CONFIG.POSITION.includes('bottom') ? '90px' : 'auto'};
            top: ${CONFIG.POSITION.includes('top') ? '90px' : 'auto'};
            ${CONFIG.POSITION.includes('right') ? 'right: 20px;' : 'left: 20px;'}
            background: ${colors.primary};
            color: white;
            padding: 15px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            max-width: 280px;
            opacity: 0;
            transform: translateY(20px);
            transition: all 0.4s ease;
            z-index: 2147483646;
            font-size: 14px;
        }

        .welcome-popup.show {
            opacity: 1;
            transform: translateY(0);
        }

        /* Chat window */
        .chat-window {
            position: absolute;
            ${CONFIG.POSITION.includes('bottom') ? 'bottom: 70px;' : 'top: 70px;'}
            ${CONFIG.POSITION.includes('right') ? 'right: 0;' : 'left: 0;'}
            width: 350px;
            height: 500px;
            background: white;
            border-radius: 8px;
            box-shadow: 0 5px 20px rgba(0, 0, 0, 0.1);
            display: none;
            flex-direction: column;
            transform: translateY(20px);
            opacity: 0;
            transition: all 0.4s ease;
            overflow: hidden;
            border: 1px solid rgba(0, 0, 0, 0.1);
        }

        .chat-window.open {
            display: flex;
            transform: translateY(0);
            opacity: 1;
        }

        /* Chat header */
        .chat-header {
            background: ${colors.primary};
            color: white;
            padding: 12px 15px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .chat-header h3 {
            margin: 0;
            font-size: 16px;
            font-weight: 500;
        }

        .chat-header-buttons {
            display: flex;
            gap: 10px;
        }

        .minimize-btn, .new-chat-btn {
            background: none;
            border: none;
            color: white;
            font-size: 18px;
            cursor: pointer;
            padding: 5px;
            border-radius: 4px;
            transition: background 0.2s;
        }

        .minimize-btn:hover, .new-chat-btn:hover {
            background: rgba(255, 255, 255, 0.2);
        }

        /* Messages container */
        .chat-messages {
            flex: 1;
            padding: 15px;
            overflow-y: auto;
            background: #f9f9f9;
        }

        /* Individual message */
        .message {
            margin-bottom: 15px;
            display: flex;
            align-items: flex-start;
        }

        .message.user {
            justify-content: flex-end;
        }

        .message-bubble {
            max-width: 80%;
            padding: 12px 15px;
            border-radius: 18px;
            font-size: 14px;
            line-height: 1.4;
            word-wrap: break-word;
        }

        .message.user .message-bubble {
            background: ${colors.primary};
            color: white;
            border-bottom-right-radius: 4px;
        }

        .message.bot .message-bubble {
            background: white;
            color: #333;
            border: 1px solid #ddd;
            border-bottom-left-radius: 4px;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
        }

        .message-avatar {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            margin: 0 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            flex-shrink: 0;
            background: #ddd;
            color: #666;
        }

        .message.bot .message-avatar {
            background: ${colors.primary};
            color: white;
        }

        .message.user .message-avatar {
            order: 2;
            background: #ddd;
            color: #666;
        }

        /* Typing indicator */
        .typing-indicator {
            display: none;
            padding: 10px 15px;
            background: white;
            border-radius: 18px;
            border-bottom-left-radius: 4px;
            max-width: 80px;
            margin-bottom: 15px;
            border: 1px solid #ddd;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
        }

        .typing-indicator.active {
            display: block;
        }

        .typing-dots {
            display: flex;
            gap: 4px;
            align-items: center;
        }

        .typing-dots span {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #999;
            animation: typing 1.4s infinite ease-in-out;
        }

        .typing-dots span:nth-child(1) {
            animation-delay: -0.32s;
        }

        .typing-dots span:nth-child(2) {
            animation-delay: -0.16s;
        }

        @keyframes typing {
            0%, 80%, 100% {
                transform: scale(0.8);
                opacity: 0.5;
            }
            40% {
                transform: scale(1.2);
                opacity: 1;
            }
        }

        /* Chat input area */
        .chat-input {
            padding: 12px;
            background: white;
            border-top: 1px solid #ddd;
            display: flex;
            gap: 8px;
        }

        .chat-input input {
            flex: 1;
            padding: 10px 15px;
            border: 1px solid #ddd;
            border-radius: 20px;
            outline: none;
            font-size: 14px;
            transition: all 0.3s ease;
        }

        .chat-input input:focus {
            border-color: ${colors.primary};
            box-shadow: 0 0 0 2px rgba(0, 102, 204, 0.2);
        }

        /* Send button */
        .send-btn {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: ${colors.primary};
            border: none;
            color: white;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            transition: all 0.3s ease;
        }

        .send-btn:hover:not(:disabled) {
            background: ${colors.secondary};
            transform: scale(1.1);
        }

        .send-btn:disabled {
            background: #ccc;
            cursor: not-allowed;
        }

        /* Error message */
        .error-msg {
            background: #ffebee;
            color: #c62828;
            padding: 10px 15px;
            border-radius: 4px;
            margin: 10px 0;
            font-size: 13px;
            border: 1px solid #ef9a9a;
        }

        /* Mobile responsive styles */
        @media (max-width: 768px) {
            .chat-window {
                width: 100vw;
                height: 100vh;
                bottom: 0;
                top: 0;
                right: 0;
                left: 0;
                border-radius: 0;
            }

            #msrit-chatbot {
                bottom: 20px;
                right: 20px;
            }

            .welcome-popup {
                max-width: 85vw;
                bottom: 80px;
                right: 20px;
                font-size: 13px;
            }
        }

        /* Scrollbar styling */
        .chat-messages::-webkit-scrollbar {
            width: 6px;
        }

        .chat-messages::-webkit-scrollbar-track {
            background: #f1f1f1;
        }

        .chat-messages::-webkit-scrollbar-thumb {
            background: #ccc;
            border-radius: 3px;
        }

        .chat-messages::-webkit-scrollbar-thumb:hover {
            background: #999;
        }
        `;

        const style = document.createElement('style');
        style.id = 'msrit-chatbot-styles';
        style.textContent = css;

        // Remove existing styles if any
        const existingStyle = document.querySelector('#msrit-chatbot-styles');
        if (existingStyle) {
            existingStyle.remove();
        }

        document.head.appendChild(style);
    }

    function createWidget() {
        const widget = document.createElement('div');
        widget.id = 'msrit-chatbot';
        widget.innerHTML = `
            <div class="welcome-popup" id="welcome-popup">
                Hello! I'm ADA, your AI assistant for MSRIT Library.
            </div>
            <button class="chat-toggle" id="chat-toggle" title="Chat with ${CONFIG.WIDGET_TITLE}" aria-label="Open chat">
                <span id="toggle-icon">💬</span>
                <div class="chat-notification" id="notification">!</div>
            </button>

            <div class="chat-window" id="chat-window">
                <div class="chat-header">
                    <h3>${CONFIG.WIDGET_TITLE}</h3>
                    <div class="chat-header-buttons">
                        <button class="new-chat-btn" id="new-chat-btn" title="New Chat" aria-label="New Chat">+</button>
                        <button class="minimize-btn" id="minimize-btn" title="Minimize" aria-label="Minimize">−</button>
                    </div>
                </div>

                <div class="chat-messages" id="chat-messages">
                    <div class="message bot">
                        <div class="message-avatar">🤖</div>
                        <div class="message-bubble">
                            <strong>Hello! I'm ADA, your AI assistant for MSRIT Library.</strong><br><br>
                            I can help you with:<br>
                            • Library resources and e-book access<br>
                            • Hours and location information<br>
                            • Placement preparation resources<br>
                            • Research and citation support<br><br>
                            ${CONFIG.CONVERSATION_MEMORY ? 'I remember our conversation, so feel free to ask follow-up questions! ' : ''}How can I assist you today?
                        </div>
                    </div>
                </div>

                <div class="typing-indicator" id="typing-indicator">
                    <div class="typing-dots">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>
                </div>

                <div class="chat-input">
                    <input
                        type="text"
                        id="chat-input"
                        placeholder="Type your message..."
                        maxlength="${CONFIG.MAX_MESSAGE_LENGTH}"
                        autocomplete="off"
                        aria-label="Type your message"
                    >
                    <button class="send-btn" id="send-btn" title="Send message" aria-label="Send message">➤</button>
                </div>
            </div>
        `;

        document.body.appendChild(widget);

        // Cache DOM elements
        chatToggle = document.getElementById('chat-toggle');
        chatWindow = document.getElementById('chat-window');
        chatInput = document.getElementById('chat-input');
        sendBtn = document.getElementById('send-btn');
        newChatBtn = document.getElementById('new-chat-btn');
        chatMessages = document.getElementById('chat-messages');
        typingIndicator = document.getElementById('typing-indicator');
        welcomePopup = document.getElementById('welcome-popup');
        notification = document.getElementById('notification');
        minimizeBtn = document.getElementById('minimize-btn');

        return widget;
    }

    async function sendToAPI(message) {
        try {
            const response = await fetch(`${CONFIG.API_BASE_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message,
                    session_id: CONFIG.CONVERSATION_MEMORY ? sessionId : null,
                    conversation_history: CONFIG.CONVERSATION_MEMORY ? conversationHistory : []
                })
            });

            if (!response.ok) {
                throw new Error(`API Error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            if (data.session_id) sessionId = data.session_id;
            if (data.message_count) messageCount = data.message_count;

            return data.response;

        } catch (error) {
            console.error('MSRIT Chatbot API Error:', error);
            throw error;
        }
    }

    function getFallbackResponse(message) {
        const msg = message.toLowerCase();

        if (msg.includes('hours') || msg.includes('time') || msg.includes('timing')) {
            return "<strong>Library Hours:</strong><br><br>Weekdays: 8:00 AM - 8:00 PM<br>Weekends: 9:00 AM - 5:00 PM<br>Digital Resources: Available 24/7<br><br>Contact: library@msrit.edu | 080-2360-4979";
        }

        if (msg.includes('ebook') || msg.includes('digital') || msg.includes('access') || msg.includes('vpn')) {
            return "<strong>Digital Access:</strong><br><br>• 200,000+ e-books available<br>• Use college credentials to login<br>• VPN required for off-campus access<br>• Research databases: SCOPUS, IEEE, SpringerLink<br><br>Need help? library@msrit.edu";
        }

        if (msg.includes('placement') || msg.includes('career') || msg.includes('job') || msg.includes('interview')) {
            return "<strong>Placement Support:</strong><br><br>• Training programs available<br>• Interview preparation sessions<br>• Resume building assistance<br>• Previous company papers<br><br>Contact: Dr. Savitha Rani M<br>placement@msrit.edu | 080-2360-4979";
        }

        if (msg.includes('research') || msg.includes('citation') || msg.includes('thesis') || msg.includes('paper')) {
            return "<strong>Research Support:</strong><br><br>• Citation help (APA, MLA, IEEE)<br>• Database access guidance<br>• Thesis formatting support<br>• Literature review assistance<br><br>Schedule consultation: library@msrit.edu";
        }

        if (msg.includes('contact') || msg.includes('help') || msg.includes('phone') || msg.includes('email')) {
            return "<strong>Contact Information:</strong><br><br>Library Main Desk:<br>library@msrit.edu | 080-2360-4979<br><br>Placement Cell:<br>placement@msrit.edu | Dr. Savitha Rani M<br><br>Location: Main Campus, Ground Floor";
        }

        if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey')) {
            return "<strong>Hello! Welcome to MSRIT Library!</strong><br><br>I'm ADA, your AI assistant. I can help you with library services, digital resources, placement support, and research assistance.<br><br>What would you like to know about today?";
        }

        if (msg.includes('thank') || msg.includes('bye') || msg.includes('goodbye')) {
            return "<strong>You're welcome!</strong><br><br>Feel free to ask me anything else about library services. Have a great day and happy learning! 📚✨<br><br>Quick contact: library@msrit.edu | 080-2360-4979";
        }

        return "<strong>I'm here to help with MSRIT Library services!</strong><br><br>I can assist with:<br>• Library resources and digital access<br>• Hours and location information<br>• Placement preparation support<br>• Research and citation help<br><br>For direct assistance:<br>library@msrit.edu | 080-2360-4979<br><br>What would you like to know more about?";
    }

    function addMessage(content, sender) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender}`;

        if (sender === 'bot') {
            msgDiv.innerHTML = `
                <div class="message-avatar">🤖</div>
                <div class="message-bubble">${formatMessage(content)}</div>
            `;
        } else {
            msgDiv.innerHTML = `
                <div class="message-bubble">${content}</div>
                <div class="message-avatar">👤</div>
            `;
        }

        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        if (CONFIG.CONVERSATION_MEMORY) {
            conversationHistory.push({
                content: content,
                sender: sender,
                timestamp: new Date().toISOString()
            });

            if (conversationHistory.length > 20) {
                conversationHistory = conversationHistory.slice(-20);
            }
        }
    }

    function showTyping(show) {
        if (show) {
            typingIndicator.classList.add('active');
            chatMessages.appendChild(typingIndicator);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        } else {
            typingIndicator.classList.remove('active');
        }
    }

    function showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-msg';
        errorDiv.innerHTML = `⚠️ ${message}`;
        chatMessages.appendChild(errorDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 5000);
    }

    function showWelcomeMessage() {
        if (welcomePopup) {
            setTimeout(() => {
                welcomePopup.classList.add('show');
            }, 1000);

            setTimeout(() => {
                welcomePopup.classList.remove('show');
                setTimeout(() => {
                    if (welcomePopup.parentNode) {
                        welcomePopup.remove();
                    }
                }, 500);
            }, CONFIG.WELCOME_MESSAGE_DURATION);
        }
    }

    function updateInputState() {
        if (chatInput && sendBtn) {
            const hasText = chatInput.value.trim().length > 0;
            sendBtn.disabled = !hasText || isTyping;
            chatInput.disabled = isTyping;
        }
    }

    async function sendMessage(message = null) {
        const text = message || chatInput?.value?.trim();

        if (!text || isTyping) return;

        addMessage(text, 'user');

        if (!message && chatInput) {
            chatInput.value = '';
        }

        isTyping = true;
        updateInputState();
        showTyping(true);

        try {
            await new Promise(resolve => setTimeout(resolve, CONFIG.TYPING_DELAY));
            const response = await sendToAPI(text);
            showTyping(false);
            addMessage(response, 'bot');
        } catch (error) {
            console.error('Chat error:', error);
            showTyping(false);
            showError('Unable to connect to the server. Showing offline response.');
            setTimeout(() => {
                addMessage(getFallbackResponse(text), 'bot');
            }, 500);
        }

        isTyping = false;
        updateInputState();

        if (chatInput && isOpen) {
            setTimeout(() => chatInput.focus(), 100);
        }
    }

    function toggleChat() {
        if (!chatWindow || !chatToggle) return;

        if (isOpen) {
            chatWindow.classList.remove('open');
            chatToggle.classList.remove('open');
            document.getElementById('toggle-icon').textContent = '💬';
            isOpen = false;
        } else {
            chatWindow.classList.add('open');
            chatToggle.classList.add('open');
            document.getElementById('toggle-icon').textContent = '✕';
            if (notification) {
                notification.classList.remove('show');
            }
            isOpen = true;

            setTimeout(() => {
                if (chatInput) chatInput.focus();
            }, 400);
        }
    }

    function newChat() {
        chatMessages.innerHTML = '';
        conversationHistory = [];
        addMessage("<strong>Hello! I'm ADA, your AI assistant for MSRIT Library.</strong><br><br>I can help you with:<br>• Library resources and e-book access<br>• Hours and location information<br>• Placement preparation resources<br>• Research and citation support<br><br>How can I assist you today?", 'bot');
    }

    function showNotification() {
        if (!isOpen && CONFIG.AUTO_SHOW_NOTIFICATION && !hasShownNotification && notification) {
            notification.classList.add('show');
            hasShownNotification = true;

            setTimeout(() => {
                notification.classList.remove('show');
            }, 10000);
        }
    }

    function createRippleEffect(event, element) {
        const ripple = document.createElement('span');
        ripple.classList.add('ripple');
        element.appendChild(ripple);

        const rect = element.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        ripple.style.width = ripple.style.height = `${size}px`;

        const x = event.clientX - rect.left - size / 2;
        const y = event.clientY - rect.top - size / 2;
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;

        setTimeout(() => ripple.remove(), 600);
    }

    function setupEvents() {
        if (chatToggle) {
            chatToggle.addEventListener('click', (e) => {
                toggleChat();
                createRippleEffect(e, chatToggle);
            });
        }

        if (chatInput) {
            chatInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                }
            });
            chatInput.addEventListener('input', updateInputState);
        }

        if (sendBtn) {
            sendBtn.addEventListener('click', (e) => {
                sendMessage();
                createRippleEffect(e, sendBtn);
            });
        }

        if (newChatBtn) {
            newChatBtn.addEventListener('click', (e) => {
                newChat();
                createRippleEffect(e, newChatBtn);
            });
        }

        if (minimizeBtn) {
            minimizeBtn.addEventListener('click', (e) => {
                toggleChat();
                createRippleEffect(e, minimizeBtn);
            });
        }
    }

    function init() {
        if (document.getElementById('msrit-chatbot')) {
            console.warn('MSRIT Chatbot already loaded');
            return;
        }

        createStyles();
        createWidget();
        setupEvents();
        updateInputState();
        showWelcomeMessage();

        if (CONFIG.AUTO_SHOW_NOTIFICATION && CONFIG.NOTIFICATION_DELAY > 0) {
            setTimeout(showNotification, CONFIG.NOTIFICATION_DELAY);
        }

        console.log('MSRIT Library Chatbot loaded successfully');
        console.log('Session ID:', sessionId);
    }

    window.MSRITChatbot = {
        open: () => !isOpen && toggleChat(),
        close: () => isOpen && toggleChat(),
        toggle: toggleChat,
        send: sendMessage,
        newChat: newChat,
        isOpen: () => isOpen,
        getSessionId: () => sessionId,
        getMessageCount: () => messageCount,
        setTheme: (theme) => {
            if (['blue', 'green', 'purple', 'orange', 'red'].includes(theme)) {
                CONFIG.THEME = theme;
                const existingStyle = document.querySelector('#msrit-chatbot-styles');
                if (existingStyle) existingStyle.remove();
                createStyles();
            }
        },
        setPosition: (position) => {
            if (['bottom-right', 'bottom-left', 'top-right', 'top-left'].includes(position)) {
                CONFIG.POSITION = position;
                const widget = document.getElementById('msrit-chatbot');
                if (widget) {
                    const newPosition = getPositionStyles(position);
                    Object.assign(widget.style, newPosition);
                }
            }
        },
        showNotification: showNotification,
        getConfig: () => ({ ...CONFIG })
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 100);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && isOpen) {
            setTimeout(() => {
                if (chatInput) chatInput.focus();
            }, 100);
        }
    });
})();