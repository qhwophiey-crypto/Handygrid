package com.handygrid.location;

import com.handygrid.location.dto.*;
import com.handygrid.location.entity.*;
import com.handygrid.user.UserRepository;
import com.handygrid.user.entity.User;

import java.util.*;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LocationManagementService {
    private final CustomerAddressRepository addresses;
    private final ProviderLocationRepository locations;
    private final ServiceAreaRepository serviceAreas;
    private final RegionRepository regions;
    private final CityRepository cities;
    private final UserRepository users;

    public LocationManagementService(CustomerAddressRepository a, ProviderLocationRepository l, ServiceAreaRepository s, RegionRepository r, CityRepository c, UserRepository u) {
        addresses = a;
        locations = l;
        serviceAreas = s;
        regions = r;
        cities = c;
        users = u;
    }

    @Transactional(readOnly = true)
    public List<CustomerAddressResponse> listAddresses(String email) {
        User u = user(email);
        return addresses.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(u.getId()).stream().map(CustomerAddressResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CustomerAddressResponse getAddress(String email, Integer id) {
        User u = user(email);
        CustomerAddress a = addresses.findByIdAndUserId(id, u.getId()).orElseThrow(() -> nf("Address was not found"));
        return CustomerAddressResponse.from(a);
    }

    @Transactional
    public CustomerAddressResponse createAddress(String email, CustomerAddressRequest req) {
        User u = user(email);
        CustomerAddress a = new CustomerAddress();
        a.setUser(u);
        applyAddress(a, req);
        boolean def = Boolean.TRUE.equals(req.isDefault()) || addresses.findFirstByUserIdAndIsDefaultTrue(u.getId()).isEmpty();
        if (def) clearDefault(u.getId());
        a.setDefault(def);
        return CustomerAddressResponse.from(addresses.save(a));
    }

    @Transactional
    public CustomerAddressResponse updateAddress(String email, Integer id, CustomerAddressRequest req) {
        User u = user(email);
        CustomerAddress a = addresses.findByIdAndUserId(id, u.getId()).orElseThrow(() -> nf("Address was not found"));
        applyAddress(a, req);
        if (Boolean.TRUE.equals(req.isDefault())) {
            clearDefault(u.getId());
            a.setDefault(true);
        } else if (Boolean.FALSE.equals(req.isDefault())) {
            a.setDefault(false);
        }
        CustomerAddress saved = addresses.save(a);
        if (Boolean.FALSE.equals(req.isDefault())) ensureDefault(u.getId());
        return CustomerAddressResponse.from(saved);
    }

    @Transactional
    public void deleteAddress(String email, Integer id) {
        User u = user(email);
        CustomerAddress a = addresses.findByIdAndUserId(id, u.getId()).orElseThrow(() -> nf("Address was not found"));
        boolean was = Boolean.TRUE.equals(a.isDefault());
        addresses.delete(a);
        if (was) ensureDefault(u.getId());
    }

    @Transactional
    public CustomerAddressResponse setDefaultAddress(String email, Integer id) {
        User u = user(email);
        CustomerAddress a = addresses.findByIdAndUserId(id, u.getId()).orElseThrow(() -> nf("Address was not found"));
        clearDefault(u.getId());
        a.setDefault(true);
        return CustomerAddressResponse.from(addresses.save(a));
    }

    private void clearDefault(Integer userId) {
        addresses.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(userId).forEach(a -> a.setDefault(false));
    }

    private void ensureDefault(Integer userId) {
        List<CustomerAddress> list = addresses.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
        if (!list.isEmpty() && list.stream().noneMatch(x -> Boolean.TRUE.equals(x.isDefault()))) list.get(0).setDefault(true);
    }

    @Transactional
    public CustomerAddressResponse selectDefaultAddress(String email, Integer id) {
        User u = user(email);
        CustomerAddress a = addresses.findByIdAndUserId(id, u.getId()).orElseThrow(() -> nf("Saved address was not found"));
        clearDefault(u.getId());
        a.setDefault(true);
        return CustomerAddressResponse.from(addresses.save(a));
    }

    @Transactional(readOnly = true)
    public List<GeographyResponse> regions() {
        return listRegions();
    }

    @Transactional(readOnly = true)
    public List<GeographyResponse> cities(Integer regionId) {
        return listCities(regionId);
    }

    @Transactional(readOnly = true)
    public List<GeographyResponse> listRegions() {
        return regions.findAllByActiveTrueOrderByNameAsc().stream().map(r -> new GeographyResponse(r.getId(), r.getCode(), r.getName(), null, null, r.isActive())).toList();
    }

    @Transactional(readOnly = true)
    public List<GeographyResponse> listCities(Integer regionId) {
        List<City> list = regionId == null ? cities.findAllByActiveTrueOrderByNameAsc() : cities.findAllByRegionIdAndActiveTrueOrderByNameAsc(regionId);
        return list.stream().map(this::cityDto).toList();
    }

    @Transactional
    public GeographyResponse createRegion(RegionRequest req) {
        String code = req.code().trim().toUpperCase(Locale.ROOT);
        if (regions.existsByCodeIgnoreCase(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Region code already exists");
        }
        Region r = new Region();
        r.setCode(code);
        r.setName(req.name().trim());
        r.setActive(req.active() == null || req.active());
        r = regions.save(r);
        return new GeographyResponse(r.getId(), r.getCode(), r.getName(), null, null, r.isActive());
    }

    @Transactional
    public GeographyResponse updateRegion(Integer id, RegionRequest req) {
        Region r = regions.findById(id).orElseThrow(() -> nf("Region was not found"));
        String code = req.code().trim().toUpperCase(Locale.ROOT), name = req.name().trim();
        boolean duplicate = regions.findAll().stream().anyMatch(x -> !x.getId().equals(id) && (x.getCode().equalsIgnoreCase(code) || x.getName().equalsIgnoreCase(name)));
        if (duplicate) throw new ResponseStatusException(HttpStatus.CONFLICT, "Region already exists");
        r.setCode(code);
        r.setName(name);
        if (req.active() != null) r.setActive(req.active());
        r = regions.save(r);
        return new GeographyResponse(r.getId(), r.getCode(), r.getName(), null, null, r.isActive());
    }

    @Transactional
    public GeographyResponse createCity(CityRequest req) {
        Region r = regions.findById(req.regionId()).orElseThrow(() -> nf("Region was not found"));
        if (!r.isActive()) throw bad("Region is inactive");
        if (cities.findByNameIgnoreCaseAndRegionId(req.name().trim(), r.getId()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "City already exists in this region");
        City c = new City();
        c.setRegion(r);
        c.setCode(req.code().trim().toUpperCase(Locale.ROOT));
        c.setName(req.name().trim());
        c.setActive(req.active() == null || req.active());
        c = cities.save(c);
        return cityDto(c);
    }

    @Transactional
    public GeographyResponse updateCity(Integer id, CityRequest req) {
        City c = cities.findById(id).orElseThrow(() -> nf("City was not found"));
        Region r = regions.findById(req.regionId()).orElseThrow(() -> nf("Region was not found"));
        if (!r.isActive()) throw bad("Region is inactive");
        City duplicate = cities.findByNameIgnoreCaseAndRegionId(req.name().trim(), r.getId()).filter(x -> !x.getId().equals(id)).orElse(null);
        if (duplicate != null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "City already exists in this region");
        c.setRegion(r);
        c.setCode(req.code().trim().toUpperCase(Locale.ROOT));
        c.setName(req.name().trim());
        if (req.active() != null) c.setActive(req.active());
        return cityDto(cities.save(c));
    }

    @Transactional(readOnly = true)
    public List<ProviderLocationResponse> listLocations(String email) {
        User p = provider(email);
        return locations.findAllByProviderIdOrderByPrimaryDescCreatedAtDesc(p.getId()).stream().map(ProviderLocationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public ProviderLocationResponse getLocation(String email, Integer id) {
        User p = provider(email);
        ProviderLocation l = locations.findByIdAndProviderId(id, p.getId()).orElseThrow(() -> nf("Provider location was not found"));
        return ProviderLocationResponse.from(l);
    }

    @Transactional
    public ProviderLocationResponse createLocation(String email, ProviderLocationRequest req) {
        User p = provider(email);
        ProviderLocation l = new ProviderLocation();
        l.setProvider(p);
        applyLocation(l, req);
        boolean primary = Boolean.TRUE.equals(req.isPrimary()) || locations.findFirstByProviderIdAndPrimaryTrue(p.getId()).isEmpty();
        if (primary) clearPrimary(p.getId(), null);
        l.setPrimary(primary);
        return ProviderLocationResponse.from(locations.save(l));
    }

    @Transactional
    public ProviderLocationResponse updateLocation(String email, Integer id, ProviderLocationRequest req) {
        User p = provider(email);
        ProviderLocation l = locations.findByIdAndProviderId(id, p.getId()).orElseThrow(() -> nf("Provider location was not found"));
        boolean was = l.isPrimary();
        applyLocation(l, req);
        boolean primary = Boolean.TRUE.equals(req.isPrimary()) || (req.isPrimary() == null && was);
        if (primary) clearPrimary(p.getId(), id);
        l.setPrimary(primary);
        ProviderLocation saved = locations.save(l);
        if (was && !primary) promotePrimary(p.getId(), id);
        return ProviderLocationResponse.from(saved);
    }

    @Transactional
    public ProviderLocationResponse selectPrimary(String email, Integer id) {
        User p = provider(email);
        ProviderLocation l = locations.findByIdAndProviderId(id, p.getId()).orElseThrow(() -> nf("Provider location was not found"));
        clearPrimary(p.getId(), id);
        l.setPrimary(true);
        return ProviderLocationResponse.from(locations.save(l));
    }

    @Transactional
    public ProviderLocationResponse setPrimaryLocation(String email, Integer id) {
        return selectPrimary(email, id);
    }

    @Transactional
    public void deleteLocation(String email, Integer id) {
        User p = provider(email);
        ProviderLocation l = locations.findByIdAndProviderId(id, p.getId()).orElseThrow(() -> nf("Provider location was not found"));
        boolean was = l.isPrimary();
        locations.delete(l);
        if (was) promotePrimary(p.getId(), id);
    }

    @Transactional(readOnly = true)
    public List<ServiceAreaResponse> listMyServiceAreas(String email) {
        return listServiceAreas(provider(email).getId());
    }

    @Transactional(readOnly = true)
    public List<ServiceAreaResponse> listServiceAreas(Integer providerId) {
        return serviceAreas.findAllByProviderIdOrderByCityNameAscAreaAsc(providerId).stream().map(ServiceAreaResponse::from).toList();
    }

    @Transactional
    public ServiceAreaResponse addServiceArea(String email, ServiceAreaRequest req) {
        User p = provider(email);
        City c = activeCity(req.cityId());
        String area = clean(req.area());
        boolean duplicate = area == null ? serviceAreas.existsByProviderIdAndCityIdAndAreaIsNull(p.getId(), c.getId()) : serviceAreas.existsByProviderIdAndCityIdAndAreaIsNull(p.getId(), c.getId()) || serviceAreas.existsByProviderIdAndCityIdAndAreaIgnoreCase(p.getId(), c.getId(), area);
        if (duplicate) throw new ResponseStatusException(HttpStatus.CONFLICT, "Service area already exists");
        ServiceArea s = new ServiceArea();
        s.setProvider(p);
        s.setCity(c);
        s.setArea(area);
        return ServiceAreaResponse.from(serviceAreas.save(s));
    }

    @Transactional
    public void deleteServiceArea(String email, Integer id) {
        User p = provider(email);
        ServiceArea s = serviceAreas.findByIdAndProviderId(id, p.getId()).orElseThrow(() -> nf("Service area was not found"));
        serviceAreas.delete(s);
    }

    @Transactional(readOnly = true)
    public boolean serves(Integer providerId, Integer cityId, String area) {
        if (providerId == null || cityId == null) return false;
        if (serviceAreas.existsByProviderIdAndCityIdAndAreaIsNull(providerId, cityId)) return true;
        return area != null && !area.isBlank() && serviceAreas.existsByProviderIdAndCityIdAndAreaIgnoreCase(providerId, cityId, area.trim());
    }

    @Transactional(readOnly = true)
    public void validateCoverage(Integer providerId, Integer cityId, String area) {
        if (serviceAreas.existsByProviderId(providerId) && !serves(providerId, cityId, area))
            throw bad("Provider does not serve the selected location");
    }

    private void applyAddress(CustomerAddress a, CustomerAddressRequest q) {
        Region r = q.regionId() == null ? regions.findByNameIgnoreCase(q.region().trim()).orElse(null) : regions.findById(q.regionId()).orElse(null);
        if (r == null || !r.isActive()) throw bad("An active region is required");
        City c = q.cityId() == null ? cities.findByNameIgnoreCaseAndRegionId(q.city().trim(), r.getId()).orElse(null) : cities.findByIdAndActiveTrue(q.cityId()).orElse(null);
        if (c == null || !c.getRegion().getId().equals(r.getId()) || !c.getRegion().isActive())
            throw bad("Select an active city in the chosen region");
        a.setLabel(clean(q.label()));
        a.setRecipientName(clean(q.recipientName()));
        a.setPhoneNumber(clean(q.phoneNumber()));
        a.setAddressLine1(q.addressLine1().trim());
        a.setAddressLine2(clean(q.addressLine2()));
        a.setArea(clean(q.area()));
        a.setCity(c.getName());
        a.setRegion(r.getName());
        a.setCityRecord(c);
        a.setRegionRecord(r);
        a.setCountryCode(q.countryCode() == null || q.countryCode().isBlank() ? "GH" : q.countryCode().toUpperCase(Locale.ROOT));
        a.setPostalCode(clean(q.postalCode()));
        a.setLatitude(q.latitude());
        a.setLongitude(q.longitude());
    }

    private void applyLocation(ProviderLocation l, ProviderLocationRequest q) {
        l.setLabel(q.label().trim());
        l.setAddressLine1(q.addressLine1().trim());
        l.setAddressLine2(clean(q.addressLine2()));
        l.setArea(clean(q.area()));
        l.setCity(activeCity(q.cityId()));
        l.setCountryCode(q.countryCode() == null || q.countryCode().isBlank() ? "GH" : q.countryCode().toUpperCase(Locale.ROOT));
        l.setLatitude(q.latitude());
        l.setLongitude(q.longitude());
    }

    private City activeCity(Integer id) {
        City c = cities.findByIdAndActiveTrue(id).orElseThrow(() -> bad("An active city is required"));
        if (!c.getRegion().isActive()) throw bad("City region is inactive");
        return c;
    }

    private void clearPrimary(Integer id, Integer except) {
        locations.findAllByProviderIdOrderByPrimaryDescCreatedAtDesc(id).stream().filter(l -> except == null || !except.equals(l.getId())).forEach(l -> l.setPrimary(false));
    }

    private void promotePrimary(Integer id, Integer except) {
        locations.findAllByProviderIdOrderByPrimaryDescCreatedAtDesc(id).stream().filter(l -> !l.getId().equals(except)).findFirst().ifPresent(l -> l.setPrimary(true));
    }

    private User user(String e) {
        return users.findByEmailIgnoreCase(e).orElseThrow(() -> nf("Account was not found"));
    }

    private User provider(String e) {
        User u = user(e);
        if (u.getRoles().stream().noneMatch(r -> "PROVIDER".equalsIgnoreCase(r.getCode())))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Provider role is required");
        return u;
    }

    private GeographyResponse cityDto(City c) {
        return new GeographyResponse(c.getId(), c.getCode(), c.getName(), c.getRegion().getId(), c.getRegion().getName(), c.isActive());
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static ResponseStatusException nf(String s) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, s);
    }

    private static ResponseStatusException bad(String s) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, s);
    }
}
