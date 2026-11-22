using Domain.Model;
using Domain.Model.DTO;
using System;
using System.Collections.Generic;
using System.Text;

namespace DocumentManagementSystem.BusinessLogic.Services.Interfaces
{
    public interface IDocumentService
    {
        Document CreateDocument(Document document);

        void UpdateDocument(int documentId, Document document);

        Task DeleteDocumentAsync(int documentId);

        Document GetDocument(int documentId);
        Task<Stream?> OpenPdfAsync(int documentId);

        List<Document> ListDocuments();

        //verändert für FileSotrage
        Task<Document> UploadDocumentAsync(Document document, Stream content, long size, string contentType);

        /*
        Document UploadDocument(Document document);
        */

        void SaveSummary(int documentId, string summary);
    }
}
