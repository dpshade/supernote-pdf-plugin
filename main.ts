import { App, Plugin, Notice, PluginSettingTab, Setting, Modal, Scope } from 'obsidian';

interface SupernoteSettings {
    supernoteIP: string;
    outputFolder: string;
}

const DEFAULT_SETTINGS: SupernoteSettings = {
    supernoteIP: '192.168.1.194',
    outputFolder: 'Supernote PDFs'
};

interface SupernoteFile {
    name: string;
    path: string;
    size?: number;
}

export default class SupernotePdfPlugin extends Plugin {
    settings: SupernoteSettings;

    async onload() {
        await this.loadSettings();

        // Add ribbon icon
        this.addRibbonIcon('search', 'Search Supernote Files', () => {
            this.openSearchModal();
        });

        // Add command
        this.addCommand({
            id: 'search-supernote-files',
            name: 'Search Supernote files',
            callback: () => {
                this.openSearchModal();
            }
        });

        // Add settings tab
        this.addSettingTab(new SupernoteSettingsTab(this.app, this));
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    openSearchModal() {
        if (!this.settings.supernoteIP) {
            new Notice('Please configure Supernote IP address in settings first');
            return;
        }
        new SupernoteSearchModal(this).open();
    }
}

abstract class SupernoteModal extends Modal {
    protected constructor(plugin: SupernotePdfPlugin) {
        super(plugin.app);

        // Remove all the default modal's children so that we can more easily customize it
        this.modalEl.replaceChildren();
        this.modalEl.addClass('prompt');
        this.modalEl.removeClass('modal');
        this.modalEl.tabIndex = -1;

        // Setup keyboard navigation
        this.scope.register([], 'ArrowDown', (e) => {
            e.preventDefault();
            this.onArrowDown();
        });

        this.scope.register([], 'ArrowUp', (e) => {
            e.preventDefault();
            this.onArrowUp();
        });

        this.scope.register([], 'Enter', (e) => {
            e.preventDefault();
            this.onEnter();
        });
    }

    protected abstract onArrowDown(): void;
    protected abstract onArrowUp(): void;
    protected abstract onEnter(): void;
}

class SupernoteSearchModal extends SupernoteModal {
    plugin: SupernotePdfPlugin;
    searchInput: HTMLInputElement;
    resultsContainer: HTMLElement;
    instructionsContainer: HTMLElement;
    files: SupernoteFile[] = [];
    filteredFiles: SupernoteFile[] = [];
    selectedIndex = 0;
    searching = false;

    constructor(plugin: SupernotePdfPlugin) {
        super(plugin);
        this.plugin = plugin;
    }

    async onOpen() {
        this.createSearchInterface();
        await this.loadFiles();
        this.setupEvents();
        this.searchInput.focus();
        this.searchInput.select();
    }

    createSearchInterface() {
        const { modalEl } = this;

        // Create search input container with Omnisearch styling
        const inputContainer = modalEl.createEl('div', { cls: 'omnisearch-input-container' });

        const inputField = inputContainer.createEl('div', { cls: 'omnisearch-input-field' });
        this.searchInput = inputField.createEl('input', {
            type: 'text',
            placeholder: 'Search Supernote files...',
            cls: 'prompt-input'
        });

        // Results container
        this.resultsContainer = modalEl.createEl('div', { cls: 'prompt-results' });

        // Instructions
        this.instructionsContainer = modalEl.createEl('div', { cls: 'prompt-instructions' });
        this.createInstructions();
    }

    createInstructions() {
        const instructions = [
            { key: '↑↓', desc: 'to navigate' },
            { key: '↵', desc: 'to convert' },
            { key: 'esc', desc: 'to close' }
        ];

        instructions.forEach(({ key, desc }) => {
            const instruction = this.instructionsContainer.createEl('div', { cls: 'prompt-instruction' });
            instruction.createEl('span', { cls: 'prompt-instruction-command', text: key });
            instruction.createEl('span', { text: desc });
        });
    }

    setupEvents() {
        this.searchInput.addEventListener('input', () => {
            this.filterFiles();
        });
    }

    protected onArrowDown(): void {
        if (this.filteredFiles.length > 0) {
            this.selectedIndex = Math.min(this.selectedIndex + 1, this.filteredFiles.length - 1);
            this.updateSelection();
        }
    }

    protected onArrowUp(): void {
        if (this.filteredFiles.length > 0) {
            this.selectedIndex = Math.max(this.selectedIndex - 1, 0);
            this.updateSelection();
        }
    }

    protected onEnter(): void {
        if (this.filteredFiles.length > 0 && this.selectedIndex >= 0) {
            this.convertFile(this.filteredFiles[this.selectedIndex]);
        }
    }

    async loadFiles() {
        this.searching = true;
        this.displaySearching();

        try {
            const allFiles = await this.loadAllNoteFiles('/');
            console.log('All .note files found:', allFiles);

            this.files = allFiles;
            this.filteredFiles = [...this.files];
            this.searching = false;
            this.displayResults();

        } catch (error) {
            console.error('Failed to load Supernote files:', error);
            this.searching = false;
            new Notice(`Failed to load files from Supernote: ${error.message}`);
            this.files = [];
            this.filteredFiles = [];
            this.displayResults();
        }
    }

    async loadAllNoteFiles(path: string): Promise<SupernoteFile[]> {
        const url = `http://${this.plugin.settings.supernoteIP}${path}`;
        console.log('Fetching directory:', url);

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const html = await response.text();
        const jsonMatch = html.match(/const json = '(.+?)'/);
        if (!jsonMatch) {
            throw new Error('Could not find JSON data in HTML response');
        }

        const jsonData = JSON.parse(jsonMatch[1]);
        const allFiles: SupernoteFile[] = [];

        // Process files in current directory
        for (const file of jsonData.fileList) {
            if (file.extension === 'note') {
                allFiles.push({
                    name: file.name,
                    path: file.uri,
                    size: file.size
                });
            } else if (file.isDirectory) {
                // Recursively load subdirectories
                try {
                    const subDirFiles = await this.loadAllNoteFiles(file.uri);
                    allFiles.push(...subDirFiles);
                } catch (error) {
                    console.warn(`Failed to load directory ${file.uri}:`, error);
                }
            }
        }

        return allFiles;
    }


    filterFiles() {
        const query = this.searchInput.value.toLowerCase();
        this.filteredFiles = this.files.filter(file =>
            file.name.toLowerCase().includes(query) ||
            file.path.toLowerCase().includes(query)
        );
        this.selectedIndex = 0;
        this.displayResults();
    }

    displaySearching() {
        this.resultsContainer.empty();
        this.resultsContainer.createEl('div', {
            text: 'Loading files from Supernote...',
            attr: { style: 'text-align: center; color: var(--text-muted); padding: 20px;' }
        });
    }

    displayResults() {
        this.resultsContainer.empty();

        if (this.searching) {
            this.displaySearching();
            return;
        }

        if (this.filteredFiles.length === 0) {
            const emptyEl = this.resultsContainer.createEl('div', {
                cls: 'suggestion-empty',
                attr: { style: 'text-align: center; color: var(--text-muted); padding: 20px;' }
            });
            emptyEl.textContent = this.searchInput.value
                ? 'No files found matching your search'
                : this.files.length === 0
                    ? 'No files available on Supernote'
                    : 'Type to search Supernote files';
            return;
        }

        this.filteredFiles.forEach((file, index) => {
            const item = this.createResultItem(file, index);
            this.resultsContainer.appendChild(item);
        });

        this.updateSelection();
    }

    createResultItem(file: SupernoteFile, index: number): HTMLElement {
        const item = createEl('div', {
            cls: 'suggestion-item mod-complex omnisearch-result',
            attr: { 'data-index': index.toString() }
        });

        // Icon container (using the same icon as Omnisearch)
        const iconEl = item.createEl('div', { cls: 'suggestion-aux' });
        iconEl.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="svg-icon"><path d="M4 1h8a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm0 1v12h8V2H4z"/></svg>`;

        // Content container
        const contentEl = item.createEl('div', { cls: 'suggestion-content' });

        // Title container
        const titleContainer = contentEl.createEl('div', { cls: 'omnisearch-result__title-container' });
        const titleEl = titleContainer.createEl('span', { cls: 'omnisearch-result__title' });

        const titleText = titleEl.createEl('span');
        titleText.textContent = file.name.replace('.note', '');

        const extension = titleEl.createEl('span', {
            cls: 'omnisearch-result__extension',
            text: '.note'
        });

        // File path (if different from name)
        if (file.path && file.path !== file.name) {
            const pathEl = contentEl.createEl('div', { cls: 'omnisearch-result__folder-path' });
            const pathIcon = pathEl.createEl('span');
            pathIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="svg-icon"><path d="M1.75 2h2.793L6.25 3.707A1 1 0 006.957 4H12.5A1.5 1.5 0 0114 5.5v7A1.5 1.5 0 0112.5 14h-9A1.5 1.5 0 012 12.5v-9A1.5 1.5 0 013.5 2H1.75z"/></svg>`;
            pathEl.createEl('span', { text: this.getPathWithoutFilename(file.path) });
        }

        // Click handler
        item.addEventListener('click', () => {
            this.selectedIndex = index;
            this.convertFile(file);
        });

        // Hover handler
        item.addEventListener('mousemove', () => {
            this.selectedIndex = index;
            this.updateSelection();
        });

        return item;
    }

    getPathWithoutFilename(path: string): string {
        const parts = path.split('/');
        parts.pop();
        return parts.join('/') || '/';
    }

    updateSelection() {
        const items = this.resultsContainer.querySelectorAll('.suggestion-item');
        items.forEach(item => item.removeClass('is-selected'));

        if (this.filteredFiles.length > 0 && this.selectedIndex >= 0) {
            const selectedEl = this.resultsContainer.querySelector(`[data-index="${this.selectedIndex}"]`) as HTMLElement;
            if (selectedEl) {
                selectedEl.addClass('is-selected');
                selectedEl.scrollIntoView({ block: 'nearest' });
            }
        }
    }

    async convertFile(file: SupernoteFile) {
        try {
            new Notice(`Converting ${file.name}...`);

            // Download file
            const response = await fetch(`http://${this.plugin.settings.supernoteIP}${file.path}`);
            if (!response.ok) throw new Error('Failed to download file');

            const arrayBuffer = await response.arrayBuffer();

            // For now, just save the .note file (PDF conversion would need WASM implementation)
            const fileName = file.name.replace('.note', '.pdf');
            const outputPath = `${this.plugin.settings.outputFolder}/${fileName}`;

            // Create fake PDF content for demo
            const pdfContent = new Uint8Array(arrayBuffer);
            await this.app.vault.createBinary(outputPath, pdfContent);

            new Notice(`Saved as ${outputPath}`);
            this.close();

        } catch (error) {
            new Notice(`Failed to convert ${file.name}: ${error.message}`);
        }
    }

    onClose() {
        // Clean up
    }
}

class SupernoteSettingsTab extends PluginSettingTab {
    plugin: SupernotePdfPlugin;

    constructor(app: App, plugin: SupernotePdfPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName('Supernote IP Address')
            .setDesc('IP address of your Supernote device (e.g., 192.168.1.100)')
            .addText(text => text
                .setPlaceholder('192.168.1.100')
                .setValue(this.plugin.settings.supernoteIP)
                .onChange(async (value) => {
                    this.plugin.settings.supernoteIP = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Output Folder')
            .setDesc('Folder where converted PDFs will be saved')
            .addText(text => text
                .setPlaceholder('Supernote PDFs')
                .setValue(this.plugin.settings.outputFolder)
                .onChange(async (value) => {
                    this.plugin.settings.outputFolder = value;
                    await this.plugin.saveSettings();
                }));
    }
}