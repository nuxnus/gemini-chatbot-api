
document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const chatBox = document.getElementById('chat-box');

    // Stores the entire conversation history
    let conversationHistory = [];

    /**
     * Formats a message with simple markdown-like syntax into HTML.
     * Handles bold, italics, links, and lists.
     * @param {string} text - The text to format.
     * @returns {string} - The HTML formatted string.
     */
    function formatMessage(text) {
        let html = text;

        // Basic XSS protection: escape HTML characters first.
        html = html.replace(/</g, "&lt;").replace(/>/g, "&gt;");

        // Convert **bold** to <strong>
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong></strong>');
        // Convert *italic* to <em>
        html = html.replace(/\*(.*?)\*/g, '<em></em>');

        // Convert URLs to clickable links
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        html = html.replace(urlRegex, '<a href="" target="_blank" rel="noopener noreferrer"></a>');

        // Process lists and newlines
        const lines = html.split('\n');
        let resultHtml = '';
        let listType = null; // Can be 'ul' or 'ol'

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const isNumbered = /^\d+\.\s/.test(line);
            const isBulleted = /^\*\s/.test(line);

            if (isNumbered) {
                if (listType !== 'ol') {
                    if (listType) resultHtml += `</${listType}>`; // Close previous list
                    resultHtml += '<ol>';
                    listType = 'ol';
                }
                resultHtml += `<li>${line.replace(/^\d+\.\s/, '')}</li>`;
            } else if (isBulleted) {
                if (listType !== 'ul') {
                    if (listType) resultHtml += `</${listType}>`; // Close previous list
                    resultHtml += '<ul>';
                    listType = 'ul';
                }
                resultHtml += `<li>${line.replace(/^\*\s/, '')}</li>`;
            } else {
                if (listType) {
                    resultHtml += `</${listType}>`; // End of a list block
                    listType = null;
                }
                resultHtml += line + (i < lines.length - 1 ? '<br>' : ''); // Add <br> except for the last line
            }
        }

        if (listType) {
            resultHtml += `</${listType}>`; // Close any open list at the very end
        }

        return resultHtml.replace(/<br>\s*<br>/g, '<br>'); // Clean up extra line breaks
    }

    /**
     * Appends a message to the chat box UI.
     * @param {string} sender - Who sent the message ('user' or 'bot').
     * @param {string} message - The message content.
     * @param {string|null} elementId - An optional ID for the message element.
     */
    function addMessageToChatBox(sender, message, elementId = null) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', `${sender}-message`);

        if (sender === 'bot') {
            messageElement.innerHTML = formatMessage(message);
        } else {
            messageElement.textContent = message;
        }
        
        if (elementId) {
            messageElement.id = elementId;
        }
        chatBox.appendChild(messageElement);
        // Scroll to the bottom of the chat box to show the latest message
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    // Handle form submission
    chatForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const userMessage = userInput.value.trim();
        if (!userMessage) return;

        addMessageToChatBox('user', userMessage);
        conversationHistory.push({ role: 'user', text: userMessage });
        userInput.value = '';

        const thinkingMessageId = `bot-thinking-${Date.now()}`;
        addMessageToChatBox('bot', 'Thinking...', thinkingMessageId);

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ conversation: conversationHistory }),
            });

            const thinkingElement = document.getElementById(thinkingMessageId);

            if (!response.ok) {
                if (thinkingElement) {
                    thinkingElement.textContent = 'Failed to get response from server.';
                }
                conversationHistory.pop();
                return;
            }

            const data = await response.json();

            if (thinkingElement) {
                if (data && data.result) {
                    thinkingElement.innerHTML = formatMessage(data.result);
                    conversationHistory.push({ role: 'model', text: data.result });
                } else {
                    thinkingElement.textContent = 'Sorry, no response received.';
                    conversationHistory.pop();
                }
                thinkingElement.removeAttribute('id');
            }

        } catch (error) {
            console.error('Error during fetch:', error);
            const thinkingElement = document.getElementById(thinkingMessageId);
            if (thinkingElement) {
                thinkingElement.textContent = 'Failed to get response from server.';
                thinkingElement.removeAttribute('id');
            }
            conversationHistory.pop();
        }
    });
});