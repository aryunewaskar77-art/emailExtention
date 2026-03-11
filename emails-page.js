document.addEventListener('DOMContentLoaded', () => {
    const importantEmailsList = document.getElementById('importantEmailsList');
    const regularEmailsList = document.getElementById('regularEmailsList');
    const importantCount = document.getElementById('importantCount');
    const regularCount = document.getElementById('regularCount');
    const lastUpdate = document.getElementById('lastUpdate');
    const refreshBtn = document.getElementById('refreshBtn');
    const manageVipsBtn = document.getElementById('manageVipsBtn');

    // Load emails on page load
    loadEmails();

    // Set up event listeners
    refreshBtn.addEventListener('click', () => {
        refreshBtn.textContent = '🔄 Refreshing...';
        refreshBtn.disabled = true;

        // Ask background script to check emails
        chrome.runtime.sendMessage({ action: 'check_now' }, () => {
            setTimeout(() => {
                loadEmails();
                refreshBtn.textContent = '🔄 Refresh';
                refreshBtn.disabled = false;
            }, 1000);
        });
    });

    manageVipsBtn.addEventListener('click', () => {
        // Open the extension popup to manage VIPs
        chrome.action.openPopup();
    });

    async function loadEmails() {
        try {
            const result = await chrome.storage.local.get(['allEmails', 'vipEmails', 'lastChecked']);
            const allEmails = result.allEmails || [];
            const vipEmails = result.vipEmails || [];

            // Separate emails into important and regular
            const importantEmails = [];
            const regularEmails = [];

            allEmails.forEach(email => {
                const isVip = vipEmails.some(vip =>
                    email.authorEmail.toLowerCase().includes(vip.toLowerCase())
                ) ||
                    email.authorEmail.toLowerCase().endsWith('@vedamsot.org') ||
                    email.authorEmail.toLowerCase().endsWith('@vedam.org');

                if (isVip) {
                    importantEmails.push({ ...email, isVip: true });
                } else {
                    regularEmails.push({ ...email, isVip: false });
                }
            });

            // Update counts
            importantCount.textContent = importantEmails.length;
            regularCount.textContent = regularEmails.length;

            // Render emails
            renderEmails(importantEmailsList, importantEmails, true);
            renderEmails(regularEmailsList, regularEmails, false);

            // Update timestamp
            if (result.lastChecked) {
                lastUpdate.textContent = formatTime(result.lastChecked);
            }

        } catch (error) {
            console.error('Error loading emails:', error);
        }
    }

    function renderEmails(container, emails, isImportant) {
        container.innerHTML = '';

        if (emails.length === 0) {
            const emptyState = document.createElement('div');
            emptyState.className = 'empty-state';
            emptyState.innerHTML = `<p>${isImportant ? 'No important emails from your VIP list.' : 'No other emails found.'}</p>`;
            container.appendChild(emptyState);
            return;
        }

        emails.forEach(email => {
            const card = createEmailCard(email);
            container.appendChild(card);
        });
    }

    function createEmailCard(email) {
        const card = document.createElement('div');
        card.className = 'email-card';
        card.onclick = () => openGmail(email);

        const header = document.createElement('div');
        header.className = 'email-header';

        const from = document.createElement('div');
        from.className = 'email-from';
        from.textContent = email.authorName || email.authorEmail;
        if (email.isVip) {
            const badge = document.createElement('span');
            badge.className = 'vip-badge';
            badge.textContent = 'VIP';
            from.appendChild(badge);
        }

        const time = document.createElement('div');
        time.className = 'email-time';
        time.textContent = formatTime(email.timestamp);

        header.appendChild(from);
        header.appendChild(time);

        const subject = document.createElement('div');
        subject.className = 'email-subject';
        subject.textContent = email.title || 'No Subject';

        const summary = document.createElement('div');
        summary.className = 'email-summary';
        summary.textContent = email.summary || 'No preview available';

        card.appendChild(header);
        card.appendChild(subject);
        card.appendChild(summary);

        return card;
    }

    function openGmail(email) {
        // Open Gmail in a new tab
        chrome.tabs.create({
            url: 'https://mail.google.com/mail/u/0/#inbox',
            active: true
        });
    }

    function formatTime(timestamp) {
        if (!timestamp) return 'Unknown';

        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins} min ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

        return date.toLocaleDateString();
    }
});
