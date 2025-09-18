# Supernote PDF Converter

Convert Supernote .note files to PDF directly in Obsidian with a clean, searchable interface.

## Features

- **Direct device access**: Connect to your Supernote device over HTTP
- **Clean search interface**: Simple input field with results list
- **Keyboard navigation**: Use arrow keys to navigate, Enter to convert, Escape to close
- **Recursive file scanning**: Finds all .note files across all directories
- **Real-time filtering**: Search results update as you type
- **Path display**: Shows file location within your Supernote directory structure

## Installation

### From Obsidian Community Plugins (Recommended)

1. Open Obsidian Settings
2. Go to Community Plugins
3. Search for "Supernote PDF Converter"
4. Install and enable the plugin

### Manual Installation

1. Download the latest release from GitHub
2. Extract the files to your vault's `.obsidian/plugins/supernote-pdf-converter/` folder
3. Reload Obsidian
4. Enable the plugin in Community Plugins settings

## Setup

1. **Connect your Supernote device**: Ensure your Supernote is connected to the same network and has the web server enabled
2. **Configure IP address**: Go to plugin settings and enter your Supernote's IP address (typically found in Settings > Wi-Fi on your device)
3. **Set output folder**: Choose where converted PDF files will be saved in your vault (default: "Supernote PDFs")

## Usage

### Opening the Search Interface

- Click the search icon in the ribbon, or
- Use the command palette (Ctrl/Cmd + P) and search for "Search Supernote files"

### Converting Files

1. Type to search for specific files
2. Use ↑/↓ arrow keys to navigate through results
3. Press Enter to convert the selected file
4. The converted PDF will be saved to your configured output folder

### Keyboard Shortcuts

- **↑/↓**: Navigate through search results
- **Enter**: Convert selected file
- **Escape**: Close the search interface

## Troubleshooting

### Connection Issues

- Ensure your Supernote device is connected to Wi-Fi
- Verify the IP address in plugin settings matches your device's IP
- Check that your computer and Supernote are on the same network
- Test the connection by opening `http://[your-supernote-ip]:8089` in a web browser

### File Conversion Issues

- Ensure you have write permissions to the output folder
- Check that the output folder exists in your vault
- Verify sufficient disk space is available

## Privacy and Security

This plugin connects directly to your Supernote device over your local network. No data is sent to external servers. All file transfers occur between your device and Obsidian vault locally.

## Support

For bug reports, feature requests, or questions, please visit the [GitHub repository](https://github.com/dpshade/supernote-pdf-plugin).

## License

MIT License - see [LICENSE](LICENSE) file for details.