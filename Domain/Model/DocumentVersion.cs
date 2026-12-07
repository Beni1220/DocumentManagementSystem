using System;
using System.Collections.Generic;
using System.Text;

namespace Domain.Model
{
    public class DocumentVersion
    {
        public int GroupId { get; set; }
        public int DocumentId { get; set; }
        public int Version { get; set; }
    }
}
