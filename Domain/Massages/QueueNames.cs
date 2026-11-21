using System;
using System.Collections.Generic;
using System.Text;

namespace Domain.Massages
{
    public static class QueueNames
    {
        public const string Ocr = "ocr_queue";
        public const string Indexing = "indexing_queue";
        public const string SummaryRequest = "summary.request";
        public const string SummaryResult = "summary.result";
    }
}
