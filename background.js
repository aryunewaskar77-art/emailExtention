const CHECK_INTERVAL_MINUTES = 1; // Check every minute
const GMAIL_FEED_URL = 'https://mail.google.com/mail/feed/atom';
const EMAILS_PAGE_URL = chrome.runtime.getURL('emails.html');

// Open emails page when Chrome starts
chrome.runtime.onStartup.addListener(() => {
    console.log('Chrome started - opening email dashboard');
    openEmailsPage();
});

// Open emails page on first install and set up alarm
chrome.runtime.onInstalled.addListener(() => {
    console.log('VIP Email Notifier installed');
    chrome.alarms.create('checkEmails', { periodInMinutes: CHECK_INTERVAL_MINUTES });
    openEmailsPage();
});

// Check emails periodically
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'checkEmails') {
        checkEmails();
    }
});

// Handle messages from popup and emails page
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'check_now') {
        checkEmails().then((result) => {
            sendResponse(result);
        });
        return true; // Keep message channel open for async response
    }
});

// Open the emails page in a new tab
async function openEmailsPage() {
    try {
        // Check if emails page is already open
        const tabs = await chrome.tabs.query({ url: EMAILS_PAGE_URL });

        if (tabs.length > 0) {
            // Focus existing tab
            await chrome.tabs.update(tabs[0].id, { active: true });
            await chrome.windows.update(tabs[0].windowId, { focused: true });
        } else {
            // Create new tab
            await chrome.tabs.create({
                url: EMAILS_PAGE_URL,
                active: true
            });
        }
    } catch (error) {
        console.error('Error opening emails page:', error);
    }
}

async function checkEmails() {
    try {
        console.log('Starting email check...');
        const cacheBuster = `?_=${Date.now()}`;
        const response = await fetch(GMAIL_FEED_URL + cacheBuster);
        console.log('Fetch status:', response.status);

        if (response.status === 401) {
            console.log('User not logged in to Gmail');
            return { status: 'error', message: 'Not logged into Gmail' };
        }

        const text = await response.text();
        const emails = parseAtomFeed(text);
        console.log(`Parsed ${emails.length} emails from feed.`);

        if (emails.length === 0) {
            // Store empty array
            await chrome.storage.local.set({
                allEmails: [],
                lastChecked: Date.now()
            });
            return { status: 'success', message: 'No new emails in feed' };
        }

        // Get VIP list from sync storage
        const { vipEmails } = await chrome.storage.sync.get('vipEmails');

        // Add timestamp to each email
        const emailsWithTimestamp = emails.map(email => ({
            ...email,
            timestamp: Date.now()
        }));

        // Store all emails and VIP list in local storage
        await chrome.storage.local.set({
            allEmails: emailsWithTimestamp,
            vipEmails: vipEmails || [],
            lastChecked: Date.now()
        });

        console.log('Emails stored successfully');

        return { status: 'success', message: `Checked. Found ${emails.length} emails.` };

    } catch (error) {
        console.error('Error checking emails:', error);
        return { status: 'error', message: 'Error: ' + error.message };
    }
}

// Simple XML parser appropriate for the Gmail Atom feed structure
function parseAtomFeed(xmlText) {
    const emails = [];

    // Extract entries
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;

    while ((match = entryRegex.exec(xmlText)) !== null) {
        const entryContent = match[1];

        const title = extractTag(entryContent, 'title');
        const summary = extractTag(entryContent, 'summary');
        const id = extractTag(entryContent, 'id');
        const authorName = extractTag(entryContent, 'name');
        const authorEmail = extractTag(entryContent, 'email');

        if (id && authorEmail) {
            emails.push({
                title,
                summary,
                id,
                authorName,
                authorEmail
            });
        }
    }

    return emails;
}

function extractTag(content, tagName) {
    const regex = new RegExp(`<${tagName}.*?>(.*?)<\/${tagName}>`, 's');
    const match = regex.exec(content);
    return match ? match[1] : '';
}
