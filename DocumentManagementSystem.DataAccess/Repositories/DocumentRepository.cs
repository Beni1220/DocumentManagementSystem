using DocumentManagementSystem.DataAccess.Context;
using DocumentManagementSystem.DataAccess.Exceptions;
using DocumentManagementSystem.DataAccess.Repositories.Interfaces;
using Domain.Model;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Text;

namespace DocumentManagementSystem.DataAccess.Repositories
{
    public class DocumentRepository : IDocumentRepository
    {
        private readonly DMSContext _context;
        public DocumentRepository(DMSContext context)
        {
            _context = context;
        }

        public void DeleteDocument(int documentId)
        {
            var document = FindDocument(documentId);
            _context.Documents.Remove(document);
            Save($"Could not delete document {documentId}.");
        }

        public Document GetDocument(int documentId)
        {
            return FindDocument(documentId);
        }

        public List<Document> ListDocuments()
        {
            try
            {
                var oldVersionIds = _context.DocumentVersions
                    .Where(v => _context.DocumentVersions.Any(other =>
                        other.GroupId == v.GroupId &&
                        other.Version > v.Version))
                    .Select(v => v.DocumentId);

                return _context.Documents
                    .Where(d => !oldVersionIds.Contains(d.Id))
                    .ToList();
            }
            catch (Exception ex)
            {
                throw new DataAccessException(
                    "Could not load the documents from the database.", ex);
            }
        }

        public void UpdateDocument(int documentId, Document newDocument)
        {
            var document = FindDocument(documentId);
            document.FileName = newDocument.FileName;
            document.Description = newDocument.Description;
            Save($"Could not update document {documentId}.");
        }

        public Document CreateDocument(Document document)
        {
            _context.Documents.Add(document);
            Save("Could not create the document.");
            return document;
        }

        public Document UploadDocument(Document document)
        {
            _context.Documents.Add(document);
            Save("Could not save the uploaded document.");
            return document;
        }

        private Document FindDocument(int documentId)
        {
            Document? document;
            try
            {
                document = _context.Documents.Find(documentId);
            }
            catch (Exception ex)
            {
                throw new DataAccessException($"Could not read document {documentId} from the database.", ex);
            }

            return document ?? throw new DocumentNotFoundException(documentId);
        }

        private void Save(string errorMessage)
        {
            try
            {
                _context.SaveChanges();
            }
            catch (DbUpdateException ex)
            {
                throw new DataAccessException(errorMessage, ex);
            }
        }

        public void UpdateSummary(int documentId, string summary)
        {
            var document = FindDocument(documentId);
            document.Summary = summary;
            Save($"Could not save the summary of document {documentId}.");
        }

        public DocumentVersion? GetDocumentVersion(int documentId)
        {
            return _context.DocumentVersions
                .FirstOrDefault(v => v.DocumentId == documentId);
        }

        public List<DocumentVersion> GetDocumentVersions(int groupId)
        {
            return _context.DocumentVersions
                .Where(v => v.GroupId == groupId)
                .OrderBy(v => v.Version)
                .ToList();
        }

        public void AddDocumentVersion(DocumentVersion version)
        {
            _context.DocumentVersions.Add(version);
            Save("Could not save document version.");
        }

        public void AddDocumentVersions(params DocumentVersion[] versions)
        {
            _context.DocumentVersions.AddRange(versions);

            try
            {
                Save("Could not save document versions.");
            }
            catch
            {
                foreach (var version in versions)
                {
                    _context.Entry(version).State = EntityState.Detached;
                }

                throw;
            }
        }

        public void DeleteDocuments(List<int> documentIds)
        {
            var documents = _context.Documents
                .Where(d => documentIds.Contains(d.Id))
                .ToList();

            _context.Documents.RemoveRange(documents);

            Save("Could not delete the documents.");
        }
    }
}
