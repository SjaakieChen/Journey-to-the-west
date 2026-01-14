import { detectHorizonRatio } from './horizonDetector';

export function initHorizonTestDemo() {
    // 1. DOM Setup
    const containerId = 'horizon-test-container';
    let container = document.getElementById(containerId);
    if (!container) {
        container = document.createElement('div');
        container.id = containerId;
        document.body.appendChild(container);
    }

    // Create file input
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.marginBottom = '20px';
    fileInput.style.display = 'block';

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.style.border = '1px solid #ccc';
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';

    // Create results display
    const resultsDiv = document.createElement('div');
    resultsDiv.style.marginTop = '20px';
    resultsDiv.style.padding = '15px';
    resultsDiv.style.backgroundColor = '#f0f0f0';
    resultsDiv.style.borderRadius = '5px';
    resultsDiv.style.fontFamily = 'monospace';

    // Append elements to container
    container.appendChild(fileInput);
    container.appendChild(canvas);
    container.appendChild(resultsDiv);

    // 2. File input handler
    fileInput.addEventListener('change', (event) => {
        const target = event.target as HTMLInputElement;
        const file = target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            resultsDiv.textContent = 'Error: Please select an image file';
            return;
        }

        // 3. Image load handler (FileReader)
        const reader = new FileReader();
        reader.onload = async (e) => {
            const imageUrl = e.target?.result as string;
            if (!imageUrl) return;

            // Create image element
            const img = new Image();
            img.onload = async () => {
                // Set canvas size to match image
                canvas.width = img.width;
                canvas.height = img.height;

                // Draw image on canvas
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resultsDiv.textContent = 'Error: Failed to get canvas context';
                    return;
                }
                ctx.drawImage(img, 0, 0);

                // 4. Detection handler (async, measure time, run detection)
                try {
                    resultsDiv.textContent = 'Detecting horizon...';

                    const startTime = performance.now();
                    const detectedRatio = await detectHorizonRatio(imageUrl);
                    const endTime = performance.now();
                    const detectionTime = endTime - startTime;

                    // 5. Visualization handler (draw horizon line)
                    const horizonY = (1 - detectedRatio) * img.height;

                    // Draw horizon line
                    ctx.strokeStyle = 'red';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(0, horizonY);
                    ctx.lineTo(img.width, horizonY);
                    ctx.stroke();

                    // 6. Results display (show ratio and timing)
                    resultsDiv.innerHTML = `
                        <div><strong>Horizon Ratio:</strong> ${detectedRatio.toFixed(3)}</div>
                        <div><strong>Detection Time:</strong> ${detectionTime.toFixed(2)} ms</div>
                        <div><strong>Image Dimensions:</strong> ${img.width} × ${img.height} px</div>
                        <div><strong>Horizon Position:</strong> ${horizonY.toFixed(1)} px from top</div>
                    `;
                } catch (error) {
                    resultsDiv.textContent = `Error: Horizon detection failed - ${error}`;
                    console.error('Horizon detection error:', error);
                }
            };

            img.onerror = () => {
                resultsDiv.textContent = 'Error: Failed to load image';
            };

            img.src = imageUrl;
        };

        reader.onerror = () => {
            resultsDiv.textContent = 'Error: Failed to read file';
        };

        reader.readAsDataURL(file);
    });

    // Initial message
    resultsDiv.textContent = 'Select an image file to test horizon detection';
}

// Auto-run if imported
initHorizonTestDemo();