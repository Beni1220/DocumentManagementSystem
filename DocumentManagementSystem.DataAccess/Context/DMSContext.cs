using Domain.Model;
using Microsoft.EntityFrameworkCore;

namespace DocumentManagementSystem.DataAccess.Context
{
    public class DMSContext : DbContext
    {
        public DMSContext(DbContextOptions<DMSContext> options)
            : base(options) { }

        public DbSet<Document> Documents { get; set; }
        public DbSet<DocumentVersion> DocumentVersions { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<DocumentVersion>()
                .HasKey(v => new { v.GroupId, v.Version });

            modelBuilder.Entity<DocumentVersion>()
                .HasIndex(v => v.DocumentId)
                .IsUnique();

            modelBuilder.Entity<DocumentVersion>()
                .HasOne<Document>()
                .WithMany()
                .HasForeignKey(v => v.DocumentId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}