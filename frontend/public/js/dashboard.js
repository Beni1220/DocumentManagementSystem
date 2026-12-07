import {
    getDocuments,
    deleteDocument,
    uploadDocument,
    searchDocuments,
    getDocumentVersions,
    uploadNewVersion
} from './api.js';


const list = document.getElementById('list');
const listError = document.getElementById('list-error');
const formError = document.getElementById('form-error');
const fileInput = document.getElementById('upload-document');
const uploadButton = document.getElementById('upload-button');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-query');
const searchStatus = document.getElementById('search-status');
const clearSearchButton = document.getElementById('clear-search');

async function loadDocuments() {
    try {
        const documents = await getDocuments();
        renderDocuments(documents);
        listError.textContent = '';
    } catch (error) {
        listError.textContent = `Could not load documents (${error.message})`;
    }
}

function renderDocuments(documents) {
    list.replaceChildren();

    if (documents.length === 0) {
        const empty = document.createElement('li');
        empty.textContent = 'No documents yet';
        list.appendChild(empty);
        return;
    }

    for (const doc of documents) {
        list.appendChild(createListItem(doc));
    }
}

function createListItem(doc) {
    const item = document.createElement('li');

    const link = document.createElement('a');
    link.textContent = doc.fileName;
    link.href = `detail.html?id=${doc.id}`;

    const versionLabel = document.createElement('span');
    versionLabel.textContent = '...';
    versionLabel.className = 'version-badge';

    getDocumentVersions(doc.id)
        .then(versions => {
            const latest = Math.max(
                ...versions.map(v => v.version)
            );
            versionLabel.textContent = `V${latest}`;
        })
        .catch(() => {
            versionLabel.textContent = 'V?';
        });

    const description = document.createElement('span');
    description.textContent = doc.description
        ? ` - ${doc.description}` : '';

    const versionButton = document.createElement('button');
    versionButton.textContent = '+ New version';
    versionButton.addEventListener('click', () =>
        handleNewVersion(doc));

    const deleteButton = document.createElement('button');
    deleteButton.textContent = 'Delete';
    deleteButton.className = 'danger';
    deleteButton.addEventListener('click', () =>
        handleDelete(doc));

    item.append(
        link,
        versionLabel,
        description,
        versionButton,
        deleteButton
    );

    return item;
}

async function handleDelete(doc) {
    if (!confirm(`Delete "${doc.fileName}" and all its versions?`)) {
        return;
    }
    try {
        await deleteDocument(doc.id);
        if (searchInput.value.trim().length >= 3) {
            await searchForDocuments();
        } else {
            await loadDocuments();
        }
    } catch (error) {
        listError.textContent = `Could not delete the document (${error.message})`;
    }
}

fileInput.addEventListener('change', () => {
    uploadButton.disabled = fileInput.files.length === 0;
});

async function handleFileUpload() {
    if (uploadButton.disabled || fileInput.files.length === 0) {
        return;
    }
    formError.textContent = '';

    try {
        uploadButton.disabled = true;
        await uploadDocument(fileInput.files[0]);
        searchInput.value = '';
        searchStatus.textContent = '';
        await loadDocuments();

        fileInput.value = '';

    } catch (error) {
        formError.textContent = `Could not upload the document (${error.message})`;
    } finally {
        uploadButton.disabled = fileInput.files.length === 0;
    }

}

async function searchForDocuments() {
    const query = searchInput.value.trim();
    if (query.length < 3) {
        searchStatus.textContent = 'Enter at least 3 characters.';
        return;
    }

    try {
        searchStatus.textContent = 'Searching…';
        const results = await searchDocuments(query);
        const documents = [];
        for (const result of results) {
            documents.push({
                id: result.documentId,
                fileName: result.fileName,
                description: result.description,
            });
        }
        renderDocuments(documents);
        if (results.length === 0) {
            searchStatus.textContent = 'No matching documents found.';
        } else {
            searchStatus.textContent = `Matching documents: ${results.length}`;
        }
        listError.textContent = '';
    } catch (error) {
        searchStatus.textContent = '';
        listError.textContent = `Search failed (${error.message}).`;
    }
}

searchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    await searchForDocuments();
});

clearSearchButton.addEventListener('click', async () => {
    searchInput.value = '';
    searchStatus.textContent = '';
    await loadDocuments();
});

function handleNewVersion(doc) {
    const input = document.createElement('input');

    input.type = 'file';
    input.accept = 'application/pdf';

    input.addEventListener('change', async () => {
        const file = input.files[0];

        if (!file) {
            return;
        }

        if (!confirm(`Upload a new version of "${doc.fileName}"?`)) {
            return;
        }

        try {
            listError.textContent = '';

            await uploadNewVersion(
                doc.id,
                file,
                doc.description
            );

            searchInput.value = '';
            searchStatus.textContent = '';

            await loadDocuments();

        } catch (error) {
            listError.textContent =
                `Could not upload new version (${error.message})`;
        }
    });

    input.click();
}

uploadButton.addEventListener('click', handleFileUpload);

loadDocuments();
