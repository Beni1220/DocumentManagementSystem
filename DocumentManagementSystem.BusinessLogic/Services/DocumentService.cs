﻿using DocumentManagementSystem.BusinessLogic.Messaging.Interfaces;
using DocumentManagementSystem.BusinessLogic.Services.Interfaces;
using DocumentManagementSystem.DataAccess.Repositories.Interfaces;
using DocumentManagementSystem.Storage.Exceptions;
using DocumentManagementSystem.Storage.Interfaces;
using Domain.Massages;
using Domain.Model;
using Microsoft.Extensions.Logging;

namespace DocumentManagementSystem.BusinessLogic.Services
{
    public class DocumentService : IDocumentService
    {
        private readonly IDocumentRepository _documentRepository;
        private readonly IMessagePublisher _publisher;
        private readonly IFileStorage _fileStorage;
        private readonly ILogger<DocumentService> _logger;
        public DocumentService(IDocumentRepository documentRepository, IMessagePublisher publisher, IFileStorage fileStorage, ILogger<DocumentService> logger)
        {
            _documentRepository = documentRepository;
            _publisher = publisher;
            _fileStorage = fileStorage;
            _logger = logger;
        }
        public async Task DeleteDocumentAsync(int documentId)
        {
            _documentRepository.DeleteDocument(documentId);
            string objectName = $"{documentId}.pdf";
            try
            {
                await _fileStorage.DeleteAsync(objectName);
            }
            catch (StorageException)
            {
                _logger.LogWarning("File {ObjectName} could not be removed from the storage", objectName);
            }
        }

        public Document GetDocument(int documentId)
        {
            return _documentRepository.GetDocument(documentId);
        }

        public List<Document> ListDocuments()
        {
            return _documentRepository.ListDocuments();
        }

        public async Task<Stream?> OpenPdfAsync(int documentId)
        {
            var document = _documentRepository.GetDocument(documentId);
            if (document.SizeInBytes <= 0)
            {
                return null;
            }

            return await _fileStorage.DownloadAsync($"{documentId}.pdf");
        }

        public void UpdateDocument(int documentId, Document document)
        {
            _documentRepository.UpdateDocument(documentId, document);
        }

        public Document CreateDocument(Document document)
        {
            return _documentRepository.CreateDocument(document);
        }

        public async Task<Document> UploadDocumentAsync(Document document, Stream content, long size, string contentType)
        {
            Document saved = _documentRepository.UploadDocument(document);
            _logger.LogInformation("Document {DocumentId} ({FileName}) saved to the database", saved.Id, saved.FileName);

            string objectName = $"{saved.Id}.pdf";
            bool fileStored = false;

            try
            {
                await _fileStorage.UploadAsync(objectName, content, size, contentType);
                fileStored = true;

                await _publisher.PublishAsync(QueueNames.Ocr, new DocumentUploadedMessage
                {
                    DocumentId = saved.Id,
                    FileName = saved.FileName,
                    ObjectName = objectName,
                    Description = saved.Description
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Upload of document {DocumentId} failed, rolling back",
                    saved.Id);

                if (fileStored)
                {
                    try
                    {
                        await _fileStorage.DeleteAsync(objectName);
                    }
                    catch (Exception storageEx)
                    {
                        _logger.LogError(storageEx,
                            "Rollback failed for file {ObjectName}",
                            objectName);
                    }
                }

                try
                {
                    _documentRepository.DeleteDocument(saved.Id);
                }
                catch (Exception dbEx)
                {
                    _logger.LogError(dbEx,
                        "Rollback failed for document {DocumentId}",
                        saved.Id);
                }

                throw;
            }

            return saved;
        }

        public void SaveSummary(int documentId, string summary)
        {
            _documentRepository.UpdateSummary(documentId, summary);
            _logger.LogInformation("Summary of document {DocumentId} saved", documentId);
        }

        public async Task<Document> UploadNewVersionAsync(
            int documentId,
            Document document,
            Stream content,
            long size,
            string contentType)
        {
            var existing = _documentRepository.GetDocument(documentId);

            var currentVersion =
                _documentRepository.GetDocumentVersion(documentId);

            int groupId = currentVersion?.GroupId ?? existing.Id;

            var versions =
                _documentRepository.GetDocumentVersions(groupId);

            int nextVersion = versions.Count == 0
                ? 2
                : versions.Max(v => v.Version) + 1;

            var saved = await UploadDocumentAsync(
                document, content, size, contentType);

            var newVersion = new DocumentVersion
            {
                GroupId = groupId,
                DocumentId = saved.Id,
                Version = nextVersion
            };

            try
            {
                if (currentVersion == null)
                {
                    var originalVersion = new DocumentVersion
                    {
                        GroupId = groupId,
                        DocumentId = existing.Id,
                        Version = 1
                    };

                    _documentRepository.AddDocumentVersions(
                        originalVersion, newVersion);
                }
                else
                {
                    _documentRepository.AddDocumentVersions(newVersion);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Could not save version {Version} for group {GroupId}",
                    nextVersion, groupId);

                await DeleteDocumentAsync(saved.Id);
                throw;
            }
            _logger.LogInformation(
                        "Version {Version} created for group {GroupId} with document ID {DocumentId}",
                        nextVersion, groupId, saved.Id);
            return saved;
        }

        public List<DocumentVersion> GetDocumentVersions(int documentId)
        {
            var document = _documentRepository.GetDocument(documentId);

            var version = _documentRepository.GetDocumentVersion(documentId);

            if (version == null)
            {
                return new List<DocumentVersion>
            {
            new DocumentVersion
                    {
                        GroupId = document.Id,
                        DocumentId = document.Id,
                        Version = 1
                    }
                };
            }

            return _documentRepository.GetDocumentVersions(version.GroupId);
        }

        public async Task<List<int>> DeleteDocumentGroupAsync(int documentId)
        {
            var versions = GetDocumentVersions(documentId);

            var documentIds = versions
                .Select(v => v.DocumentId)
                .ToList();

            _documentRepository.DeleteDocuments(documentIds);

            foreach (var id in documentIds)
            {
                string objectName = $"{id}.pdf";

                try
                {
                    await _fileStorage.DeleteAsync(objectName);
                }
                catch (StorageException)
                {
                    _logger.LogWarning(
                        "File {ObjectName} could not be removed from the storage",
                        objectName);
                }
            }

            _logger.LogInformation(
                "Deleted document group containing {Count} versions",
                documentIds.Count);

            return documentIds;
        }
    }
}
