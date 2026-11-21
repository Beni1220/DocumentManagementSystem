using System;
using System.Collections.Generic;
using System.Text;

namespace Domain.Massages
{
    public class SummaryRequestMessage
    {
        public int DocumentId { get; set; }
        public string Text { get; set; } = default!;
    }
}