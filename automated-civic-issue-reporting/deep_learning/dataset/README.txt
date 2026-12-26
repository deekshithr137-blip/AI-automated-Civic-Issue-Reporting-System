Add correctly labelled PNG, JPG, JPEG, or WEBP photos in these folders:

Pothole/
Garbage/
Water Leakage/
Drainage Problem/
Streetlight Problem/

The training script requires at least 10 images in every folder so that every class can contribute to the train, validation, and held-out test sets. The split is deterministic and approximately 70/20/10 per class. Images are converted to RGB and resized to 224x224 during loading. Test images are not used to fit the model; test metrics and class counts are saved to deep_learning/saved_model/evaluation.json.

Ten images per class is only a minimum for running the script, not enough to claim reliable predictions. Use a much larger, varied, correctly labelled dataset, inspect the split for near-duplicate images, and review the held-out results before enabling a model for users.

Dataset source review
=====================

No datasets have been downloaded and no model has been trained. The public dataset pages checked so far do not provide a clean, licensing-verified set for all five exact categories:

- Pothole: Kaggle's Pothole Detection Dataset (https://www.kaggle.com/datasets/andrewmvd/pothole-detection) describes 665 images with PASCAL VOC bounding boxes and a Database Contents License (DbCL) v1.0. It is an object-detection dataset, not a five-class image-classification dataset. Check the original image rights and DbCL terms before reusing its contents.
- Pothole: Kaggle's Pothole Detection Dataset (https://www.kaggle.com/datasets/atulyakumar98/pothole-detection-dataset) states 300+ images and labels its upload CC0, but its description says the images were scraped from the internet. That metadata alone does not establish rights to every underlying image, so do not redistribute or train on it without resolving provenance.
- Garbage: Kaggle's Garbage Classification dataset (https://www.kaggle.com/datasets/asdasdasasdas/garbage-classification) has six household-material classes (cardboard, glass, metal, paper, plastic, trash) and 2,467 images per its description. Its license says “Data files © Original Authors”; it is not evidence that these images can be reused, and household-waste photos do not necessarily represent street litter.
- Water Leakage: Kaggle's Image Dataset for Surface Oil and Water Leakage (https://www.kaggle.com/datasets/dimpleb/image-dataset-for-surface-oil-and-water-leakage) lists CC BY-SA 4.0 and says it was developed for UAV multispectral surface-leak detection. The page does not specify image counts or establish that its labels match municipal pipe leaks; inspect the archive and attribution/share-alike requirements before considering it.
- Streetlight: Kaggle's Street Light Fault Prediction Dataset (https://www.kaggle.com/datasets/vizeno/street-light-fault-prediction-dataset) lists MIT, but its description is synthetic bulb telemetry in a table, not labelled streetlight photos.
- Drainage: No matching image-classification dataset was verified in the searches. Sewer-defect point-cloud/segmentation datasets and flood prediction tables are not substitutes for labelled photos of municipal drainage problems.

Do not silently map unrelated classes (for example, household recycling to street garbage, or telemetry rows to streetlight photos). Keep AI classification unavailable until there are real, appropriately licensed examples for every class. For Kaggle downloads, configure the Kaggle CLI credentials locally as described by Kaggle; never put API tokens in this repository or share them in chat. Preserve the source, license, attribution, and version alongside each imported dataset.