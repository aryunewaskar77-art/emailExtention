document.addEventListener('DOMContentLoaded', () => {
    const emailInput = document.getElementById('emailInput');
    const addBtn = document.getElementById('addBtn');
    const vipList = document.getElementById('vipList');
    const clearAllBtn = document.getElementById('clearAllBtn');
    const messageDiv = document.getElementById('message');

    // Load saved emails
    loadEmails();

    // Add email
    addBtn.addEventListener('click', () => {
        addEmail();
    });

    emailInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addEmail();
        }
    });

    // Clear all
    clearAllBtn.addEventListener('click', () => {
        chrome.storage.sync.set({ vipEmails: [] }, () => {
            loadEmails();
            showMessage('List cleared', 'success');
        });
    });

    function addEmail() {
        const email = emailInput.value.trim();

        if (!validateEmail(email)) {
            showMessage('Please enter a valid email address', 'error');
            return;
        }

        chrome.storage.sync.get(['vipEmails'], (result) => {
            const emails = result.vipEmails || [];

            if (emails.includes(email)) {
                showMessage('Email is already in the list', 'error');
                return;
            }

            emails.push(email);
            chrome.storage.sync.set({ vipEmails: emails }, () => {
                emailInput.value = '';
                loadEmails();
                showMessage('Email added successfully', 'success');
            });
        });
    }

    function removeEmail(emailToRemove) {
        chrome.storage.sync.get(['vipEmails'], (result) => {
            const emails = result.vipEmails || [];
            const updatedEmails = emails.filter(email => email !== emailToRemove);

            chrome.storage.sync.set({ vipEmails: updatedEmails }, () => {
                loadEmails();
            });
        });
    }

    function loadEmails() {
        chrome.storage.sync.get(['vipEmails'], (result) => {
            const emails = result.vipEmails || [];
            renderList(emails);
        });
    }

    function renderList(emails) {
        vipList.innerHTML = '';

        if (emails.length === 0) {
            vipList.innerHTML = '<li class="empty-state">No VIP emails added yet.</li>';
            return;
        }

        emails.forEach(email => {
            const li = document.createElement('li');
            li.className = 'vip-item';

            const span = document.createElement('span');
            span.textContent = email;

            const btn = document.createElement('button');
            btn.className = 'delete-btn';
            btn.innerHTML = '&times;';
            btn.title = 'Remove';
            btn.addEventListener('click', () => removeEmail(email));

            li.appendChild(span);
            li.appendChild(btn);
            vipList.appendChild(li);
        });
    }

    function validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    function showMessage(msg, type) {
        messageDiv.textContent = msg;
        messageDiv.className = `message ${type}`;
        setTimeout(() => {
            messageDiv.textContent = '';
            messageDiv.className = 'message';
        }, 3000);
    }
});
