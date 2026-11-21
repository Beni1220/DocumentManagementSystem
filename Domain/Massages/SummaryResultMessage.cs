using System;
using System.Collections.Generic;
using System.Text;

namespace Domain.Massages
{
    public class SummaryResultMessage
    {
        public int DocumentId { get; set; }
        public bool Success { get; set; }
        public string? Summary { get; set; }
        public string? Error { get; set; }
    }
}