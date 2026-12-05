from PIL import Image
import os

# List of images to convert
images = ['icon.png', 'adaptive-icon.png', 'splash-icon.png', 'favicon.png']

for img_name in images:
    img_path = os.path.join('assets', img_name)
    if os.path.exists(img_path):
        try:
            # Open the image (regardless of actual format)
            img = Image.open(img_path)
            # Convert to RGB if necessary (PNG supports RGBA, but let's ensure compatibility)
            if img.mode in ('RGBA', 'LA', 'P'):
                # Keep transparency
                img = img.convert('RGBA')
            else:
                img = img.convert('RGB')
            # Save as proper PNG
            img.save(img_path, 'PNG')
            print(f"✓ Converted {img_name} to PNG")
        except Exception as e:
            print(f"✗ Error converting {img_name}: {e}")
    else:
        print(f"⚠ File not found: {img_path}")
