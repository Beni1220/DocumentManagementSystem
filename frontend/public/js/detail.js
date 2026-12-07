import {
    getDocument,
    updateDocument,
    deleteDocument,
    getDocumentVersions
} from './api.js';

const title = document.getElementById('title');
const message = document.getElementById('message');
const details = document.getElementById('details');
const editForm = document.getElementById('edit-form');
const editError = document.getElementById('edit-error');
const deleteButton = document.getElementById('delete-button');

const versionSelect = document.getElementById('version-select');
const versionError = document.getElementById('version-error');
const pdfPreview = document.getElementById('pdf-preview');

const id = new URLSearchParams(window.location.search).get('id');

let currentDocument = null;
let currentVersion = null;

function addRow(label, value) {
    const dt = document.createElement('dt');
    dt.textContent = label;

    const dd = document.createElement('dd');
    dd.textContent = value;

    details.append(dt, dd);
}

function renderDocument(doc) {
    currentDocument = doc;
    title.textContent = doc.fileName;

    details.replaceChildren();

    addRow('ID', doc.id);
    addRow('Version', currentVersion ?? 'Unknown');
    addRow('Description', doc.description || '(none)');
    addRow('Uploaded', new Date(doc.uploadedAt).toLocaleString());
    addRow('Summary', doc.summary || 'Not available yet');

    editForm.elements.fileName.value = doc.fileName;
    editForm.elements.description.value = doc.description ?? '';
}

async function loadVersions() {
    try {
        const versions = await getDocumentVersions(id);

        versions.sort((a, b) => b.version - a.version);

        versionSelect.replaceChildren();

        for (const version of versions) {
            const option = document.createElement('option');

            option.value = version.documentId;
            option.textContent = `Version ${version.version}`;

            if (version.version === versions[0].version) {
                option.textContent += ' (Latest)';
            }

            if (Number(version.documentId) === Number(id)) {
                option.selected = true;
                currentVersion = version.version;
            }

            versionSelect.appendChild(option);
        }

        versionError.textContent = '';

    } catch (error) {
        console.error(error);
        versionError.textContent =
            `Could not load versions (${error.message})`;
    }
}

async function loadDetail() {
    if (!id) {
        message.textContent = 'No document id given';
        return;
    }

    try {
        const doc = await getDocument(id);

        await loadVersions();

        renderDocument(doc);

        pdfPreview.src = `/api/documents/${id}/pdf`;

        editForm.hidden = false;
        deleteButton.hidden = false;

    } catch (error) {
        message.textContent =
            `Could not load document (${error.message})`;
    }
}

async function handleSave(event) {
    event.preventDefault();

    const fileName = editForm.elements.fileName.value.trim();
    const description = editForm.elements.description.value.trim();

    if (fileName === '') {
        editError.textContent = 'File name must not be empty';
        return;
    }

    editError.textContent = '';

    try {
        const updated = await updateDocument(currentDocument.id, {
            ...currentDocument,
            fileName,
            description
        });

        renderDocument(updated);

    } catch (error) {
        editError.textContent =
            `Could not save changes (${error.message})`;
    }
}

async function handleDelete() {
    if (!confirm(`Delete "${title.textContent}" and all its versions?`)) {
        return;
    }

    try {
        await deleteDocument(id);
        window.location.href = 'index.html';
    } catch (error) {
        message.textContent =
            `Could not delete document (${error.message})`;
    }
}

versionSelect.addEventListener('change', () => {
    window.location.href =
        `detail.html?id=${encodeURIComponent(versionSelect.value)}`;
});

editForm.addEventListener('submit', handleSave);
deleteButton.addEventListener('click', handleDelete);

loadDetail();