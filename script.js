// Function to handle showing the clicked section and hiding others
        function showSection(sectionId) {
            // Hide all sections first
            var sections = document.querySelectorAll('.portfolio-section');
            sections.forEach(function(section) {
                section.style.display = 'none';
            });
            
            // Show the specific section that was clicked
            document.getElementById(sectionId).style.display = 'block';
        }
