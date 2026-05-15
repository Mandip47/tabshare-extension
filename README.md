# TabShare Extension

A lightweight Chrome extension to save and share your tab groups effortlessly.

## Features

### 📤 Share Tab Groups

- **Quick Share**: Select one or multiple tab groups and generate a shareable code
- **Multiple Formats**: Export as compact share code, full URL link, or JSON
- **Easy Copy**: One-click copy to clipboard for any format

### 📥 Import Tabs

- **Paste & Go**: Import tabs from share codes, links, or JSON
- **Live Preview**: See what you're importing before opening tabs
- **Auto-Group**: Opens imported tabs in a new organized group

### 💾 Save Clusters

- **Auto-Save**: Every share is automatically saved
- **Quick Access**: View up to 20 recent saves
- **Manage**: Open, copy, or delete saved clusters anytime

### 🎨 Visual Organization

- **Color-Coded Groups**: Each group has its own color for easy identification
- **Tab Previews**: See favicon and title previews before importing
- **Compact UI**: Clean, minimal popup design

## Installation

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the extension folder
5. The TabShare icon appears in your toolbar

## How to Use

### Share Your Tabs

1. Click the TabShare icon
2. You'll see all your tab groups
3. Click on groups to select them (✓ checkmark appears)
4. Click **Share Selected**
5. Choose your format:
   - **Copy Code**: Compact shareable code
   - **Copy Link**: Full URL to share
   - **Copy JSON**: Full data format

### Import Tabs

1. Go to the **Import** tab
2. Paste a share code, link, or JSON
3. Preview will show what's being imported
4. Click **Import** to open all tabs in a new group

### Manage Saved Clusters

1. Go to the **Saved** tab
2. View your recently shared clusters
3. **Open Tabs**: Quickly open any saved cluster
4. **Copy Code**: Get the code to share again
5. **Delete**: Remove from your history

## File Structure

```
tabshare-extension/
├── manifest.json       # Extension configuration
├── popup.html          # Popup UI
├── popup.js            # Main logic (this file)
├── popup.css           # Styling
├── background.js       # Background service worker
└── icons/              # Extension icons
```

## Technical Details

### Encoding

- Tab groups are encoded to base64 for compact sharing
- Supports both encoded and raw JSON formats
- Automatically detects format type

### Storage

- Saved clusters stored in Chrome's local storage
- Keeps up to 20 most recent saves
- Persists across browser sessions

### Compatibility

- Works with all tab groups and colors
- Extracts favicons from URLs
- HTML-safe escaping for all user content

## Privacy

- ✅ All processing happens locally
- ✅ No data sent to external servers
- ✅ No tracking or analytics
- ✅ Share codes are just encoded tab data
