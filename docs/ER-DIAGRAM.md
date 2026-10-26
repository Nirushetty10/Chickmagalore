# Entity relationships

Phase 1 models are implemented in `server/prisma/schema.prisma`.
The "Planned" block shows the target design from the spec, built in later phases.

```mermaid
erDiagram
  User ||--o{ UserRole : has
  User ||--o{ VerificationToken : has
  User ||--o{ PasswordResetToken : has
  User ||--o{ RefreshToken : has
  Destination ||--o{ DestinationAlias : "known as"
  Destination ||--o{ Attraction : contains
```

## Planned (not yet implemented)

```mermaid
erDiagram
  User ||--o{ ProviderMembership : belongs
  Business ||--o{ ProviderMembership : has
  Business ||--o{ Listing : owns
  ListingCategory ||--o{ Listing : classifies
  Listing ||--o{ ListingImage : has
  Listing ||--o{ ListingPrice : has
  Listing ||--o{ ListingAmenity : has
  Amenity ||--o{ ListingAmenity : in
  Listing ||--o{ ListingModerationEvent : audited
  Attraction ||--o{ AttractionImage : has
  Attraction ||--o{ AttractionTagMapping : tagged
  User ||--o{ Trip : plans
  Trip ||--o{ ItineraryDay : has
  ItineraryDay ||--o{ ItineraryStop : has
  Trip ||--o{ TripServiceRequest : requests
  Listing ||--o{ Enquiry : receives
  Trip ||--o{ Enquiry : groups
  Enquiry ||--o{ EnquiryMessage : has
  Enquiry ||--o{ Quote : receives
  Enquiry ||--o{ EnquiryStatusHistory : logs
  Listing ||--o{ Review : has
  Review ||--o{ ReviewReport : reported
```
